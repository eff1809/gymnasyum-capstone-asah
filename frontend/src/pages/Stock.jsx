import { useCallback, useEffect, useState } from 'react'
import { MinusCircle, RefreshCw } from 'lucide-react'
import { errMsg, itemsApi, movementsApi } from '../services/api'
import { Alert, Badge, Button, Empty, Field, Modal, PageHeader, Spinner, inputCls } from '../components/ui'

// Indikator lokal berbasis stok minimum (bukan hasil model ML).
function indicator(i) {
  if (i.stock <= i.minStock) return { color: 'red', label: 'Perlu restock' }
  if (i.stock <= i.minStock * 1.5) return { color: 'amber', label: 'Mendekati minimum' }
  return { color: 'green', label: 'Aman' }
}

const blankOut = { itemId: '', quantity: '1', notes: '' }

export default function Stock() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState(null)
  const [outOpen, setOutOpen] = useState(false)
  const [form, setForm] = useState(blankOut)
  const [formErr, setFormErr] = useState({})
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      setItems(await itemsApi.list())
    } catch (e) {
      setError(errMsg(e))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const selected = items.find((i) => String(i.id) === String(form.itemId))

  const submitOut = async (ev) => {
    ev.preventDefault()
    const q = Number(form.quantity)
    const e = {}
    if (!form.itemId) e.itemId = 'Pilih barang.'
    if (!Number.isInteger(q) || q < 1) e.quantity = 'Jumlah minimal 1 dan harus bilangan bulat.'
    else if (selected && q > selected.stock) e.quantity = `Melebihi stok saat ini (${selected.stock}).`
    setFormErr(e)
    if (Object.keys(e).length) return
    setSaving(true)
    try {
      await movementsApi.createOut(form)
      setMsg({ type: 'success', text: `Pemakaian ${q} x ${selected?.name ?? 'barang'} tercatat. Stok sudah dikurangi.` })
      setOutOpen(false)
      setForm(blankOut)
      await load()
    } catch (err) {
      setFormErr({ form: errMsg(err) })
    }
    setSaving(false)
  }

  const needRestock = items.filter((i) => i.stock <= i.minStock).length

  return (
    <div>
      <PageHeader
        title="Stok Terkini"
        subtitle="Jumlah stok saat ini dan indikator batas minimum."
        action={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { setLoading(true); load() }}><RefreshCw size={16} /> Muat ulang</Button>
            <Button onClick={() => { setForm(blankOut); setFormErr({}); setOutOpen(true) }} disabled={items.length === 0}>
              <MinusCircle size={16} /> Catat Pemakaian
            </Button>
          </div>
        }
      />

      {msg && <div className="mb-4"><Alert type={msg.type} onClose={() => setMsg(null)}>{msg.text}</Alert></div>}
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {!loading && items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-4 sm:max-w-md">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs text-slate-500">Jumlah barang</p>
            <p className="text-xl font-bold">{items.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs text-slate-500">Perlu restock</p>
            <p className={`text-xl font-bold ${needRestock ? 'text-red-600' : ''}`}>{needRestock}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : items.length === 0 ? <Empty>Belum ada data barang.</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-3">Barang</th><th className="p-3">Kategori</th><th className="p-3 text-right">Stok</th><th className="p-3 text-right">Minimum</th><th className="p-3">Indikator</th></tr>
            </thead>
            <tbody>
              {items.map((i) => {
                const ind = indicator(i)
                return (
                  <tr key={i.id} className="border-t border-slate-100">
                    <td className="p-3 font-medium">{i.name}</td>
                    <td className="p-3">{i.category}</td>
                    <td className="p-3 text-right font-semibold">{Math.max(0, i.stock)} {i.unit || ''}</td>
                    <td className="p-3 text-right">{i.minStock}</td>
                    <td className="p-3"><Badge color={ind.color}>{ind.label}</Badge></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {outOpen && (
        <Modal title="Catat Pemakaian (Stok Keluar)" onClose={() => setOutOpen(false)}>
          <form onSubmit={submitOut} className="space-y-3" noValidate>
            {formErr.form && <Alert>{formErr.form}</Alert>}
            <Field label="Barang" error={formErr.itemId}>
              <select className={inputCls} value={form.itemId} onChange={set('itemId')}>
                <option value="">-- Pilih barang --</option>
                {items.map((i) => <option key={i.id} value={i.id}>{i.name} (stok {i.stock})</option>)}
              </select>
            </Field>
            <Field label="Jumlah dipakai" error={formErr.quantity}>
              <input type="number" min="1" step="1" className={inputCls} value={form.quantity} onChange={set('quantity')} onWheel={(e) => e.currentTarget.blur()} />
            </Field>
            <Field label="Catatan (opsional)">
              <input className={inputCls} value={form.notes} onChange={set('notes')} placeholder="Contoh: dipakai untuk kelas pagi" />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setOutOpen(false)}>Batal</Button>
              <Button type="submit" loading={saving}>Simpan</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
