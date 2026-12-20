import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, CreditCard, Minus, Package, Plus, Receipt, Save } from 'lucide-react'
import { errMsg, itemsApi, paymentsApi, purchasesApi } from '../services/api'
import { hariIni, rupiah } from '../utils/format'
import { Alert, Button, Empty, Field, PageHeader, Spinner } from '../components/ui'

const blank = (date = hariIni()) => ({ itemId: '', quantity: '1', date, paymentMethodId: '' })
const control = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#1450C8] focus:ring-2 focus:ring-[#1450C8]/15 disabled:bg-slate-50 disabled:text-slate-500'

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
  const payment = payments.find((p) => String(p.id) === String(form.paymentMethodId))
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
    <div className="w-full">
      <PageHeader title="Catat Pembelian" subtitle="Pembelian menambah stok barang secara otomatis." />

      {status.state !== 'idle' && (
        <div className="mb-4">
          <Alert type={status.state === 'processing' ? 'info' : status.state} onClose={status.state === 'processing' ? undefined : () => setStatus({ state: 'idle', text: '' })}>
            {status.text}
          </Alert>
        </div>
      )}

      {noMaster ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <Empty>
            {items.length === 0 ? 'Belum ada barang aktif. ' : ''}
            {payments.length === 0 ? 'Belum ada metode pembayaran aktif. ' : ''}
            Minta admin menambahkannya di menu Barang dan Pembayaran.
          </Empty>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Package size={18} className="text-[#1450C8]" /> Detail Barang</div>

            <Field label="Barang" error={errors.itemId}>
              <select className={control} value={form.itemId} onChange={set('itemId')}>
                <option value="">-- Pilih barang --</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} (stok {i.stock})</option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Jumlah unit" error={errors.quantity}>
                <div className="flex h-11 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <button type="button" aria-label="Kurangi" onClick={() => setQty((validQty ? qty : 1) - 1)}
                    className="flex w-12 items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200"><Minus size={16} /></button>
                  <input type="number" inputMode="numeric" min="1" step="1"
                    className="w-full border-x border-slate-200 text-center text-base font-semibold text-slate-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    value={form.quantity} onChange={set('quantity')} onWheel={(e) => e.currentTarget.blur()} />
                  <button type="button" aria-label="Tambah" onClick={() => setQty((validQty ? qty : 0) + 1)}
                    className="flex w-12 items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200"><Plus size={16} /></button>
                </div>
              </Field>
              <Field label="Harga satuan">
                <input className={`${control} h-11`} value={item ? rupiah(item.price) : '-'} disabled />
              </Field>
            </div>

            <Field label="Tanggal transaksi" error={errors.date}>
              <div className="relative">
                <CalendarDays size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="date" className={`${control} pl-10`} value={form.date} onChange={set('date')} />
              </div>
            </Field>

            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"><CreditCard size={16} className="text-slate-400" /> Metode pembayaran</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {payments.map((p) => {
                  const active = String(p.id) === String(form.paymentMethodId)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setForm({ ...form, paymentMethodId: p.id })}
                      className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                        active ? 'border-[#1450C8] bg-blue-50 text-[#1450C8] ring-1 ring-[#1450C8]' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {p.name}
                    </button>
                  )
                })}
              </div>
              {errors.paymentMethodId && <p className="mt-1.5 text-xs text-red-600">{errors.paymentMethodId}</p>}
            </div>
          </section>

          <aside className="lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
              <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-900"><Receipt size={18} className="text-[#1450C8]" /> Ringkasan Transaksi</div>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Barang</dt><dd className="text-right font-medium text-slate-900">{item ? item.name : '-'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Harga satuan</dt><dd className="font-medium text-slate-900">{item ? rupiah(item.price) : '-'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Jumlah</dt><dd className="font-medium text-slate-900">{validQty ? `${qty} ${item?.unit || 'unit'}` : '-'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Pembayaran</dt><dd className="font-medium text-slate-900">{payment ? payment.name : '-'}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-slate-500">Subtotal</dt><dd className="font-medium text-slate-900">{rupiah(total)}</dd></div>
              </dl>
              <div className="my-5 border-t border-dashed border-slate-200" />
              <div className="flex items-end justify-between">
                <span className="text-sm font-medium text-slate-500">Total</span>
                <span className="text-3xl font-bold tracking-tight text-slate-900">{rupiah(total)}</span>
              </div>
              <Button type="submit" loading={status.state === 'processing'} className="mt-6 w-full !rounded-xl !bg-[#1450C8] !py-3 hover:!bg-[#1043A8]"><Save size={16} /> Simpan Transaksi</Button>
            </div>
          </aside>
        </form>
      )}
    </div>
  )
}
