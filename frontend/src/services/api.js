import axios from 'axios'
import * as mock from './mockDb'

// VITE_USE_MOCK=false -> pakai backend Express (apps/api). true -> localStorage mock.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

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