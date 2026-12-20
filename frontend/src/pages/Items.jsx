import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { errMsg, itemsApi } from '../services/api'
import { rupiah } from '../utils/format'
import { Alert, Button, Empty, Field, Modal, PageHeader, Spinner, inputCls } from '../components/ui'

const blank = { name: '', category: '', unit: 'pcs', price: '', stock: '0', minStock: '0' }

function validate(f, isEdit) {
  const e = {}
  if (!String(f.name).trim()) e.name = 'Nama barang wajib diisi.'
  if (!String(f.category).trim()) e.category = 'Kategori wajib diisi.'
  if (!String(f.unit).trim()) e.unit = 'Satuan wajib diisi.'
  if (f.price === '' || Number.isNaN(+f.price)) e.price = 'Harga wajib diisi.'
  else if (+f.price < 0) e.price = 'Harga tidak boleh negatif.'
  if (!isEdit) {
    if (f.stock === '' || Number.isNaN(+f.stock)) e.stock = 'Stok awal wajib diisi.'
    else if (+f.stock < 0 || !Number.isInteger(+f.stock)) e.stock = 'Stok awal harus bilangan bulat dan tidak negatif.'
  }
  if (f.minStock === '' || Number.isNaN(+f.minStock)) e.minStock = 'Stok minimum wajib diisi.'
  else if (+f.minStock < 0 || !Number.isInteger(+f.minStock)) e.minStock = 'Stok minimum harus bilangan bulat dan tidak negatif.'
  return e
}

export default function Items() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null)
  const [editing, setEditing] = useState(null) // null | 'new' | item
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      setItems(await itemsApi.list())
    } catch (e) {
      setMsg({ type: 'error', text: errMsg(e) })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const open = (item) => {
    setEditing(item || 'new')
    setForm(item
      ? { name: item.name, category: item.category, unit: item.unit || 'pcs', price: String(item.price), stock: String(item.stock), minStock: String(item.minStock) }
      : blank)
    setErrors({})
  }

  const save = async (ev) => {
    ev.preventDefault()
    const isEdit = editing !== 'new'
    const errs = validate(form, isEdit)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      if (isEdit) await itemsApi.update(editing.id, form)
      else await itemsApi.create(form)
      setMsg({ type: 'success', text: isEdit ? 'Barang berhasil diperbarui.' : 'Barang berhasil ditambahkan.' })
      setEditing(null)
      await load()
    } catch (e) {
      setErrors({ form: errMsg(e) })
    }
    setSaving(false)
  }

  const remove = async (item) => {
    if (!window.confirm(`Nonaktifkan barang "${item.name}"? Riwayat transaksinya tetap tersimpan.`)) return
    setBusyId(item.id)
    try {
      await itemsApi.remove(item.id)
      setMsg({ type: 'success', text: `Barang "${item.name}" dinonaktifkan.` })
      await load()
    } catch (e) {
      setMsg({ type: 'error', text: errMsg(e) })
    }
    setBusyId(null)
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div>
      <PageHeader title="Kelola Barang" subtitle="Master data barang, harga, dan stok."
        action={<Button onClick={() => open()}><Plus size={16} /> Tambah Barang</Button>} />
      {msg && <div className="mb-4"><Alert type={msg.type} onClose={() => setMsg(null)}>{msg.text}</Alert></div>}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : items.length === 0 ? <Empty>Belum ada barang. Klik "Tambah Barang".</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-3">Nama</th><th className="p-3">Kategori</th><th className="p-3 text-right">Harga</th><th className="p-3 text-right">Stok</th><th className="p-3 text-right">Min</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{i.name}</td>
                  <td className="p-3">{i.category}</td>
                  <td className="p-3 text-right whitespace-nowrap">{rupiah(i.price)}</td>
                  <td className="p-3 text-right">{i.stock} {i.unit || ''}</td>
                  <td className="p-3 text-right">{i.minStock}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" className="!px-2 !py-1" onClick={() => open(i)}><Pencil size={14} /> Edit</Button>
                      <Button variant="ghost" className="!px-2 !py-1 text-red-600" loading={busyId === i.id} onClick={() => remove(i)} aria-label={`Nonaktifkan ${i.name}`}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Tambah Barang' : 'Edit Barang'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-3" noValidate>
            {errors.form && <Alert>{errors.form}</Alert>}
            <Field label="Nama barang" error={errors.name}><input className={inputCls} value={form.name} onChange={set('name')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kategori" error={errors.category}><input className={inputCls} value={form.category} onChange={set('category')} placeholder="Contoh: Minuman" /></Field>
              <Field label="Satuan" error={errors.unit}><input className={inputCls} value={form.unit} onChange={set('unit')} placeholder="pcs, botol, sachet" /></Field>
            </div>
            <Field label="Harga satuan (Rp)" error={errors.price}><input type="number" min="0" className={inputCls} value={form.price} onChange={set('price')} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stok awal" error={errors.stock}>
                <input type="number" min="0" className={inputCls} value={form.stock} onChange={set('stock')} disabled={editing !== 'new'} />
              </Field>
              <Field label="Stok minimum" error={errors.minStock}><input type="number" min="0" className={inputCls} value={form.minStock} onChange={set('minStock')} /></Field>
            </div>
            {editing !== 'new' && <p className="text-xs text-slate-500">Stok berubah lewat Pembelian dan Catat Pemakaian, bukan dari form ini.</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button type="submit" loading={saving}>Simpan</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
