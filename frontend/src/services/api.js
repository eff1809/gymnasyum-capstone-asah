import axios from 'axios'
import * as mock from './mockDb'

// Mode mock (localStorage) HANYA aktif jika VITE_USE_MOCK=true secara eksplisit.
// Default = pakai backend Express (apps/api), supaya build Vercel tidak diam-diam memakai data palsu.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const http = axios.create({
  // Backend default berjalan di port 5000 (apps/api/.env.example)
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  timeout: 30000, // free tier bisa cold start
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Token kedaluwarsa/dicabut -> paksa login ulang
http.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e?.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login')
    }
    return Promise.reject(e)
  },
)

// Backend mengirim error sebagai { success:false, error:{ code, message } }
export const errMsg = (e) =>
  e?.response?.data?.error?.message ||
  e?.response?.data?.message ||
  (e?.code === 'ECONNABORTED' ? 'Server lambat merespons. Coba lagi sebentar lagi.' : '') ||
  e?.message ||
  'Terjadi kesalahan. Coba lagi.'

// Backend membungkus data sebagai { success:true, data:... }
const unwrap = (r) => r.data?.data ?? r.data
const call = (mockFn, httpFn) => (USE_MOCK ? mockFn() : httpFn())

// ---------- Mapper: bentuk backend (snake_case, UUID) -> bentuk yang dipakai halaman ----------
// ---------- Normalisasi field AI (prediksi kondisi stok dari model ML) ----------
// Label resmi model (ai-service/app/features.py): Safe | Need Attention | Restock Priority
export const AI_LABELS = ['Safe', 'Need Attention', 'Restock Priority']

// Terima variasi penulisan ('safe', 'NEED_ATTENTION', 'restock-priority') -> label resmi; selain itu null
const normAiStatus = (v) => {
  if (v === null || v === undefined || v === '') return null
  const key = String(v).toLowerCase().replace(/[_-]+/g, ' ').trim()
  return AI_LABELS.find((l) => l.toLowerCase() === key) ?? null
}

// Confidence model berupa 0..1 (FastAPI). Jika backend sudah mengirim 0..100, tetap dipakai. Hasil: 0..1 atau null
const normAiConfidence = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return null
  if (n <= 1) return n
  if (n <= 100) return n / 100
  return null
}

const toUser = (u) => ({ ...u, role: String(u.role || '').toLowerCase() }) // 'ADMIN' -> 'admin'
const toItem = (p) => ({
  id: p.id,
  name: p.name,
  category: p.category_name ?? '',
  categoryId: p.category_id,
  unit: p.unit,
  price: Number(p.price), // NUMERIC dari pg dikirim sebagai string
  stock: Number(p.stock),
  minStock: Number(p.minimum_stock),
  active: p.is_active,
  // Field AI diteruskan apa adanya + versi ternormalisasi. Jika backend belum mengirim -> null (UI pakai indikator lokal)
  ai_status: p.ai_status ?? null,
  ai_confidence: p.ai_confidence ?? null,
  aiStatus: normAiStatus(p.ai_status ?? p.ai_prediction),
  aiConfidence: normAiConfidence(p.ai_confidence),
  aiModelVersion: p.ai_model_version ?? null,
})
const toPayment = (m) => ({ id: m.id, name: m.name, active: m.is_active, description: m.description })
const toMovement = (m) => ({
  id: m.id,
  itemName: m.product_name,
  type: m.movement_type === 'OUT' ? 'out' : 'in', // INITIAL/IN/ADJUSTMENT(+) tampil sebagai Masuk
  rawType: m.movement_type,
  quantity: Number(m.quantity),
  stockBefore: Number(m.stock_before),
  stockAfter: Number(m.stock_after),
  reference: m.purchase_number || m.notes || m.movement_type,
  createdAt: m.created_at,
})
const toPurchase = (p) => {
  const items = p.items || []
  return {
    id: p.id,
    number: p.purchase_number,
    itemName: items.map((i) => i.product_name).join(', ') || `${p.total_items ?? 0} barang`,
    quantity: items.reduce((s, i) => s + Number(i.quantity), 0),
    total: Number(p.total_amount),
    date: p.purchase_date,
    paymentMethod: p.payment_method_name,
    createdBy: p.user_name,
    status: p.status,
  }
}

// Kategori: form Barang memakai teks bebas, backend butuh category_id (UUID).
// Cari kategori dengan nama sama (case-insensitive); jika nonaktif, aktifkan lagi; jika belum ada, buat baru (ADMIN).
async function resolveCategoryId(name) {
  const clean = String(name || '').trim()
  const list = unwrap(await http.get('/categories', { params: { search: clean } }))
  const found = list.find((c) => c.name.toLowerCase() === clean.toLowerCase())
  if (found) {
    if (found.is_active === false) await http.put(`/categories/${found.id}`, { is_active: true })
    return found.id
  }
  return unwrap(await http.post('/categories', { name: clean })).id
}

export const authApi = {
  login: (b) =>
    call(
      () => mock.login(b),
      async () => {
        // Backend login memakai email, bukan username
        const d = unwrap(await http.post('/auth/login', { email: b.username, password: b.password }))
        return { token: d.token, user: toUser(d.user) }
      },
    ),
  logout: () => (USE_MOCK ? Promise.resolve() : http.post('/auth/logout').catch(() => {})),
}

export const itemsApi = {
  list: () =>
    call(mock.listItems, async () => unwrap(await http.get('/products', { params: { is_active: true } })).map(toItem)),
  create: (b) =>
    call(
      () => mock.createItem(b),
      async () =>
        toItem(
          unwrap(
            await http.post('/products', {
              category_id: await resolveCategoryId(b.category),
              name: b.name.trim(),
              unit: (b.unit || 'pcs').trim(),
              price: Number(b.price),
              stock: Number(b.stock),
              minimum_stock: Number(b.minStock),
            }),
          ),
        ),
    ),
  update: (id, b) =>
    call(
      () => mock.updateItem(id, b),
      async () =>
        toItem(
          unwrap(
            await http.put(`/products/${id}`, {
              category_id: await resolveCategoryId(b.category),
              name: b.name.trim(),
              unit: (b.unit || 'pcs').trim(),
              price: Number(b.price),
              minimum_stock: Number(b.minStock),
            }),
          ),
        ),
    ),
  remove: (id) => (USE_MOCK ? Promise.resolve({ id }) : http.delete(`/products/${id}`).then(unwrap)),
}

export const paymentsApi = {
  list: () => call(mock.listPayments, async () => unwrap(await http.get('/payment-methods')).map(toPayment)),
  create: (b) => call(() => mock.createPayment(b), async () => toPayment(unwrap(await http.post('/payment-methods', { name: b.name.trim() })))),
  // Backend tidak punya endpoint /toggle: ambil status sekarang lalu PUT is_active kebalikannya
  toggle: (id) =>
    call(
      () => mock.togglePayment(id),
      async () => {
        const cur = unwrap(await http.get(`/payment-methods/${id}`))
        return toPayment(unwrap(await http.put(`/payment-methods/${id}`, { is_active: !cur.is_active })))
      },
    ),
  remove: (id) => call(() => mock.removePayment(id), async () => unwrap(await http.delete(`/payment-methods/${id}`))),
}

export const purchasesApi = {
  // List backend hanya header (tanpa nama barang) -> ambil detail per transaksi untuk tabel Riwayat
  list: () =>
    call(mock.listPurchases, async () => {
      const headers = unwrap(await http.get('/purchases'))
      const details = await Promise.all(headers.map((h) => http.get(`/purchases/${h.id}`).then(unwrap).catch(() => h)))
      return details.map(toPurchase)
    }),
  // Form halaman Pembelian: { itemId, quantity, date, paymentMethodId }
  create: (b) =>
    call(
      () => mock.createPurchase(b),
      async () => {
        const product = unwrap(await http.get(`/products/${b.itemId}`))
        const created = unwrap(
          await http.post('/purchases', {
            payment_method_id: b.paymentMethodId,
            status: 'COMPLETED', // WAJIB: default backend PENDING -> stok tidak bertambah & tidak masuk ringkasan
            purchase_date: b.date,
            items: [{ product_id: b.itemId, quantity: Number(b.quantity), unit_price: Number(product.price) }],
          }),
        )
        return toPurchase(created)
      },
    ),
}

export const movementsApi = {
  list: () => call(mock.listMovements, async () => unwrap(await http.get('/stock-movements')).map(toMovement)),
  // Pemakaian / stok keluar: { itemId, quantity, notes }
  createOut: (b) =>
    USE_MOCK ? Promise.reject({ message: 'Pemakaian stok hanya tersedia saat tersambung ke backend.' }) : http.post('/stock-movements', { product_id: b.itemId, movement_type: 'OUT', quantity: Number(b.quantity), notes: b.notes || null }).then(unwrap),
}

export const reportsApi = {
  // period: 'day' | 'week' | 'month' (ADMIN saja). Respons kosong berisi message 'belum ada data'
  purchaseSummary: (period = 'day') =>
    USE_MOCK ? Promise.resolve({ period, total_transactions: 0, grand_total_amount: 0, message: 'belum ada data', items: [] }) : http.get('/reports/purchase-summary', { params: { period } }).then(unwrap),
}

// ---------- Ringkasan Generative AI ----------
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : [])

// Bentuk respons ai-service (/api/v1/generate/summary) yang diteruskan backend:
// { source: 'ai'|'fallback', summary:{ purchase_summary, inventory_insight, attention_products[], recommendations[], limitations[] },
//   facts:{...}, model?, validation[] }  -> bisa juga dibungkus { success, data }
const toAiSummary = (d, period) => {
  const s = d?.summary || {}
  const isAi = d?.source === 'ai'
  const limitations = asList(s.limitations).map(String)
  // Template FastAPI menaruh alasan fallback sebagai item terakhir 'limitations'
  const reason = isAi ? '' : d?.fallback_reason || d?.reason || limitations[limitations.length - 1] || ''
  return {
    period, // periode yang diminta dari tab (day|week|month)
    source: isAi ? 'ai' : 'fallback',
    model: d?.model || null,
    reason,
    purchaseSummary: s.purchase_summary || '',
    inventoryInsight: s.inventory_insight || '',
    attentionProducts: asList(s.attention_products).map((a) => ({
      productId: a?.product_id != null ? String(a.product_id) : '',
      name: a?.name || a?.product_name || '',
      reason: a?.reason || '',
    })),
    recommendations: asList(s.recommendations).map(String),
    limitations: isAi ? limitations : limitations.filter((l) => l !== reason),
    facts: d?.facts || null,
    validation: asList(d?.validation).map(String),
    generatedAt: new Date().toISOString(),
  }
}

// Mode mock: tidak memanggil AI, buat ringkasan template dari data lokal agar alur UI tetap bisa didemokan
async function mockAiSummary(period) {
  const items = await mock.listItems()
  const status = (i) => (i.stock <= i.minStock ? 'Restock Priority' : i.stock <= i.minStock * 1.5 ? 'Need Attention' : 'Safe')
  const counts = { Safe: 0, 'Need Attention': 0, 'Restock Priority': 0 }
  items.forEach((i) => { counts[status(i)] += 1 })
  return {
    source: 'fallback',
    facts: { period, jumlah_produk: items.length, jumlah_per_status: counts },
    summary: {
      purchase_summary: `Periode ${period}: data pembelian mock tidak dihitung.`,
      inventory_insight: `Dari ${items.length} produk: Safe ${counts.Safe}, Need Attention ${counts['Need Attention']}, Restock Priority ${counts['Restock Priority']}.`,
      attention_products: items
        .filter((i) => status(i) !== 'Safe')
        .map((i) => ({ product_id: String(i.id), name: i.name, reason: `Status lokal: ${status(i)} (stok ${i.stock}).` })),
      recommendations: ['Admin disarankan meninjau produk berstatus Need Attention dan Restock Priority. Sistem tidak melakukan pembelian otomatis.'],
      limitations: ['Ringkasan cadangan berbasis template (bukan hasil AI).', 'Mode mock aktif: layanan AI tidak dipanggil.'],
    },
    validation: [],
  }
}

export const aiApi = {
  // period: 'day' | 'week' | 'month' (sama dengan tab di halaman Ringkasan). ADMIN saja.
  // Backend yang menyusun data stok + pembelian lalu meneruskan ke ai-service; frontend cukup kirim periode.
  summary: async (period = 'day') => {
    if (USE_MOCK) return toAiSummary(await mockAiSummary(period), period)
    try {
      // Gemini + validasi + retry bisa > 30 detik saat cold start -> timeout khusus 60 detik
      const r = await http.post('/ai/summary', { period }, { timeout: 60000 })
      return toAiSummary(unwrap(r), period)
    } catch (e) {
      const st = e?.response?.status
      if (st === 404) throw { message: 'Fitur Ringkasan AI belum tersedia di server (endpoint /ai/summary belum ada). Hubungi tim backend.' }
      if (st === 403) throw { message: 'Ringkasan AI hanya dapat dibuat oleh Admin.' }
      if (st === 502 || st === 503 || st === 504) throw { message: 'Layanan AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.' }
      if (e?.code === 'ECONNABORTED') throw { message: 'Layanan AI terlalu lama merespons. Coba lagi sebentar lagi.' }
      throw e
    }
  },
}
