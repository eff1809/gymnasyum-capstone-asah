// Backend tiruan berbasis localStorage. Dipakai selama VITE_USE_MOCK=true.
const KEY = 'gym_mock_db'
const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms))
const fail = (message) => Promise.reject({ message })

const seed = {
  seq: 100,
  users: [
    { id: 1, username: 'admin', password: 'admin123', name: 'Admin Gymnasyum', role: 'admin' },
    { id: 2, username: 'staff', password: 'staff123', name: 'Staff Gymnasyum', role: 'staff' },
  ],
  items: [
    { id: 1, name: 'Air Mineral 600ml', category: 'Minuman', price: 5000, stock: 40, minStock: 10 },
    { id: 2, name: 'Protein Shake', category: 'Suplemen', price: 25000, stock: 12, minStock: 10 },
    { id: 3, name: 'Handuk Gym', category: 'Perlengkapan', price: 35000, stock: 3, minStock: 5 },
  ],
  payments: [
    { id: 1, name: 'Tunai', active: true },
    { id: 2, name: 'QRIS', active: true },
    { id: 3, name: 'Transfer Bank', active: true },
    { id: 4, name: 'Debit', active: false },
  ],
  purchases: [],
  movements: [],
}

const load = () => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* abaikan, pakai seed */ }
  localStorage.setItem(KEY, JSON.stringify(seed))
  return structuredClone(seed)
}
const save = (db) => localStorage.setItem(KEY, JSON.stringify(db))
const nextId = (db) => ++db.seq

export const resetMock = () => localStorage.removeItem(KEY)

// ---------- Auth ----------
export async function login({ username, password }) {
  await wait()
  const u = load().users.find((x) => x.username === username && x.password === password)
  if (!u) return fail('Username atau password salah.')
  const { password: _p, ...user } = u
  return { token: `mock-token-${u.id}`, user }
}

// ---------- Barang ----------
export async function listItems() { await wait(250); return load().items }

export async function createItem(b) {
  await wait()
  const db = load()
  const item = { id: nextId(db), name: b.name.trim(), category: b.category.trim(), price: +b.price, stock: +b.stock, minStock: +b.minStock }
  db.items.push(item); save(db)
  return item
}

export async function updateItem(id, b) {
  await wait()
  const db = load()
  const it = db.items.find((x) => x.id === id)
  if (!it) return fail('Barang tidak ditemukan.')
  Object.assign(it, { name: b.name.trim(), category: b.category.trim(), price: +b.price, minStock: +b.minStock })
  save(db)
  return it
}

// ---------- Metode pembayaran ----------
export async function listPayments() { await wait(250); return load().payments }

export async function createPayment({ name }) {
  await wait()
  const db = load()
  if (db.payments.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) return fail('Metode pembayaran sudah ada.')
  const p = { id: nextId(db), name: name.trim(), active: true }
  db.payments.push(p); save(db)
  return p
}

export async function togglePayment(id) {
  await wait(250)
  const db = load()
  const p = db.payments.find((x) => x.id === id)
  if (!p) return fail('Metode tidak ditemukan.')
  p.active = !p.active; save(db)
  return p
}

export async function removePayment(id) {
  await wait(250)
  const db = load()
  db.payments = db.payments.filter((x) => x.id !== id); save(db)
  return { id }
}

// ---------- Pembelian & pergerakan stok ----------
export async function createPurchase(b) {
  await wait(900)
  const db = load()
  const user = JSON.parse(localStorage.getItem('user') || '{}')
  const item = db.items.find((x) => x.id === +b.itemId)
  const pay = db.payments.find((x) => x.id === +b.paymentMethodId)
  if (!item) return fail('Barang tidak ditemukan.')
  if (!(+b.quantity > 0)) return fail('Jumlah harus lebih dari 0.')
  if (!b.date) return fail('Tanggal wajib diisi.')
  if (!pay || !pay.active) return fail('Metode pembayaran tidak valid atau nonaktif.')

  const before = item.stock
  item.stock += +b.quantity // asumsi tim: pembelian = barang masuk (stok bertambah)
  const purchase = {
    id: nextId(db), itemId: item.id, itemName: item.name, quantity: +b.quantity,
    unitPrice: item.price, total: item.price * +b.quantity, date: b.date,
    paymentMethod: pay.name, createdBy: user.name || 'Tidak diketahui', createdAt: new Date().toISOString(),
  }
  db.purchases.unshift(purchase)
  db.movements.unshift({
    id: nextId(db), itemName: item.name, type: 'in', quantity: +b.quantity,
    stockBefore: before, stockAfter: item.stock, reference: `PUR-${purchase.id}`, createdAt: purchase.createdAt,
  })
  save(db)
  return purchase
}

export async function listPurchases() { await wait(250); return load().purchases }
export async function listMovements() { await wait(250); return load().movements }
