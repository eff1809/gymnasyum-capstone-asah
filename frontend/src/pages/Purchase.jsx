import { useCallback, useEffect, useState } from 'react'
import { Minus, Plus, Save } from 'lucide-react'
import { errMsg, itemsApi, paymentsApi, purchasesApi } from '../services/api'
import { hariIni, rupiah } from '../utils/format'
import { Alert, Button, Empty, Field, PageHeader, Spinner, inputCls } from '../components/ui'

const blank = (date = hariIni()) => ({ itemId: '', quantity: '1', date, paymentMethodId: '' })

export default function Purchase() {
  const [items, setItems] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(() => blank())
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState({ state: 'idle', text: '' }) // idle | processing | success | error

  const loadData = useCallback(async () => {
    const [i, p] = await Promise.all([itemsApi.list(), paymentsApi.list()])
    setItems(i.filter((x) => x.active !== false))
    setPayments(p.filter((x) => x.active))
  }, [])

  useEffect(() => {
    loadData()
      .catch((e) => setStatus({ state: 'error', text: `Gagal memuat data: ${errMsg(e)}` }))
      .finally(() => setLoading(false))
  }, [loadData])

  const item = items.find((i) => String(i.id) === String(form.itemId))
  const qty = Number(form.quantity)
  const validQty = Number.isInteger(qty) && qty >= 1
  const total = item && validQty ? item.price * qty : 0

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const setQty = (n) => setForm({ ...form, quantity: String(Math.max(1, n)) })

  const validate = () => {
    const e = {}
    if (!form.itemId) e.itemId = 'Pilih barang.'
    if (form.quantity === '' || Number.isNaN(qty)) e.quantity = 'Jumlah wajib diisi.'
    else if (!validQty) e.quantity = 'Jumlah minimal 1 dan harus bilangan bulat.'
    if (!form.date) e.date = 'Tanggal wajib diisi.'
    if (!form.paymentMethodId) e.paymentMethodId = 'Pilih metode pembayaran.'
    else if (!payments.some((p) => String(p.id) === String(form.paymentMethodId))) e.paymentMethodId = 'Metode pembayaran tidak valid.'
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
      setForm(blank(form.date))
      setErrors({})
      await loadData()
    } catch (e) {
      setStatus({ state: 'error', text: `Gagal: ${errMsg(e)}` })
    }
  }

  if (loading) return <Spinner />

  const noMaster = items.length === 0 || payments.length === 0

  return (
    <div className="max-w-xl">
      <PageHeader title="Catat Pembelian" subtitle="Pembelian menambah stok barang secara otomatis." />
      <div className="space-y-4">
        {status.state !== 'idle' && (
          <Alert type={status.state === 'processing' ? 'info' : status.state} onClose={status.state === 'processing' ? undefined : () => setStatus({ state: 'idle', text: '' })}>
            {status.text}
          </Alert>
        )}

        {noMaster ? (
          <div className="rounded-xl border border-slate-200 bg-white">
            <Empty>
              {items.length === 0 ? 'Belum ada barang aktif. ' : ''}
              {payments.length === 0 ? 'Belum ada metode pembayaran aktif. ' : ''}
              Minta admin menambahkannya di menu Barang dan Pembayaran.
            </Empty>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <Field label="Barang" error={errors.itemId}>
              <select className={inputCls} value={form.itemId} onChange={set('itemId')}>
                <option value="">-- Pilih barang --</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} (stok {i.stock})</option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Jumlah unit" error={errors.quantity}>
                <div className="flex">
                  <button type="button" aria-label="Kurangi" onClick={() => setQty((validQty ? qty : 1) - 1)}
                    className="rounded-l-lg border border-r-0 border-slate-300 bg-white px-3 hover:bg-slate-100"><Minus size={14} /></button>
                  <input type="number" inputMode="numeric" min="1" step="1" className={`${inputCls} rounded-none text-center`}
                    value={form.quantity} onChange={set('quantity')} onWheel={(e) => e.currentTarget.blur()} />
                  <button type="button" aria-label="Tambah" onClick={() => setQty((validQty ? qty : 0) + 1)}
                    className="rounded-r-lg border border-l-0 border-slate-300 bg-white px-3 hover:bg-slate-100"><Plus size={14} /></button>
                </div>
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
              <span className="text-sm text-slate-500">
                Total{item && validQty ? ` (${qty} x ${rupiah(item.price)})` : ''}
              </span>
              <span className="text-lg font-bold">{rupiah(total)}</span>
            </div>

            <Button type="submit" loading={status.state === 'processing'} className="w-full"><Save size={16} /> Simpan Transaksi</Button>
          </form>
        )}
      </div>
    </div>
  )
}
