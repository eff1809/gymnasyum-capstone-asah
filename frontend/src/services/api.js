import axios from 'axios'
import * as mock from './mockDb'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1',
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Ambil pesan error yang ramah dari error Axios / mock
export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Terjadi kesalahan. Coba lagi.'

// Asumsi kontrak: respons { data: ... }. Sesuaikan setelah sepakat dengan Dicka.
const call = (mockFn, httpFn) => (USE_MOCK ? mockFn() : httpFn().then((r) => r.data.data ?? r.data))

export const authApi = {
  login: (b) => call(() => mock.login(b), () => http.post('/auth/login', b)),
}
export const itemsApi = {
  list: () => call(mock.listItems, () => http.get('/items')),
  create: (b) => call(() => mock.createItem(b), () => http.post('/items', b)),
  update: (id, b) => call(() => mock.updateItem(id, b), () => http.put(`/items/${id}`, b)),
}
export const paymentsApi = {
  list: () => call(mock.listPayments, () => http.get('/payment-methods')),
  create: (b) => call(() => mock.createPayment(b), () => http.post('/payment-methods', b)),
  toggle: (id) => call(() => mock.togglePayment(id), () => http.patch(`/payment-methods/${id}/toggle`)),
  remove: (id) => call(() => mock.removePayment(id), () => http.delete(`/payment-methods/${id}`)),
}
export const purchasesApi = {
  list: () => call(mock.listPurchases, () => http.get('/purchases')),
  create: (b) => call(() => mock.createPurchase(b), () => http.post('/purchases', b)),
}
export const movementsApi = {
  list: () => call(mock.listMovements, () => http.get('/stock-movements')),
}
