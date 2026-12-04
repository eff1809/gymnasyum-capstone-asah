import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { errMsg, itemsApi, paymentsApi, purchasesApi } from '../services/api'
import { hariIni, rupiah } from '../utils/format'
import { Alert, Button, Field, PageHeader, Spinner, inputCls } from '../components/ui'

const blank = () => ({ itemId: '', quantity: '', date: hariIni(), paymentMethodId: '' })

export default function Purchase() {
  const [items, setItems] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState({ state: 'idle', text: '' }) // idle | processing | success | error

  const loadItems = async () => setItems(await itemsApi.list())

  useEffect(() => {
    Promise.all([itemsApi.list(), paymentsApi.list()])
      .then(([i, p]) => { setItems(i); setPayments(p.filter((x) => x.active)) })
      .catch((e) => setStatus({ state: 'error', text: errMsg(e) }))
      .finally(() => setLoading(false))
  }, [])

  const item = items.find((i) => i.id === +form.itemId)
  const qty = +form.quantity
  const total = item && qty > 0 ? item.price * qty : 0
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const validate = () => {
    const e = {}
    if (!form.itemId) e.itemId = 'Pilih barang.'
    if (form.quantity === '' || Number.isNaN(qty)) e.quantity = 'Jumlah wajib diisi.'
    else if (!Number.isInteger(qty) || qty <= 0) e.quantity = 'Jumlah harus bilangan bulat lebih dari 0.'
    if (!form.date) e.date = 'Tanggal wajib diisi.'
    if (!form.paymentMethodId) e.paymentMethodId = 'Pilih metode pembayaran.'
    else if (!payments.some((p) => p.id === +form.paymentMethodId)) e.paymentMethodId = 'Metode pembayaran tidak valid.'
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return setStatus({ state: 'error', text: 'Transaksi gagal: periksa kembali isian yang ditandai.' })

    setStatus({ state: 'processing', text: 'Sedang diproses...' })
    try {
      const p = await purchasesApi.create(form)
      setStatus({ state: 'success', text: `Berhasil! ${p.quantity} x ${p.itemName} tersimpan (${rupiah(p.total)}). Stok sudah diperbarui.` })
      setForm({ ...blank(), date: form.date })
      await loadItems()
    } catch (e) {
      setStatus({ state: 'error', text: `Gagal: ${errMsg(e)}` })
    }
  }

  if (loading) return <Spinner />

  return (
    <div className="max-w-xl">
      <PageHeader title="Catat Pembelian" subtitle="Pembelian menambah stok barang secara otomatis." />
      <div className="space-y-4">
        {status.state !== 'idle' && (
          <Alert type={status.state === 'processing' ? 'info' : status.state}>{status.text}</Alert>
        )}
        <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
          <Field label="Barang" error={errors.itemId}>
            <select className={inputCls} value={form.itemId} onChange={set('itemId')}>
              <option value="">-- Pilih barang --</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} (stok {i.stock})</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Jumlah unit" error={errors.quantity}>
              <input type="number" className={inputCls} value={form.quantity} onChange={set('quantity')} />
            </Field>
            <Field label="Harga satuan">
              <input className={inputCls} value={item ? rupiah(item.price) : '-'} disabled />
            </Field>
          </div>
          <Field label="Tanggal transaksi" error={errors.date}>
            <input type="date" className={inputCls} value={form.date} onChange={set('date')} />
          </Field>
          <Field label="Metode pembayaran" error={errors.paymentMethodId}>
            <select className={inputCls} value={form.paymentMethodId} onChange={set('paymentMethodId')}>
              <option value="">-- Pilih metode --</option>
              {payments.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
            <span className="text-sm text-slate-500">Total</span>
            <span className="text-lg font-bold">{rupiah(total)}</span>
          </div>
          <Button type="submit" loading={status.state === 'processing'} className="w-full"><Save size={16} /> Simpan Transaksi</Button>
        </form>
      </div>
    </div>
  )
}
