import { useCallback, useEffect, useState } from 'react'
import { Info, MinusCircle, RefreshCw, Sparkles } from 'lucide-react'
import { errMsg, itemsApi, movementsApi } from '../services/api'
import { Alert, Badge, Button, Empty, Field, Modal, PageHeader, Spinner, inputCls } from '../components/ui'

// Status hasil model ML (ai-service). Label dibiarkan sesuai keluaran model, arti ditampilkan sebagai tooltip.
const AI_STATUS = {
  Safe: { color: 'green', label: 'Safe', hint: 'Aman' },
  'Need Attention': { color: 'amber', label: 'Need Attention', hint: 'Perlu diperhatikan' },
  'Restock Priority': { color: 'red', label: 'Restock Priority', hint: 'Prioritas restock' },
}

// Indikator lokal berbasis stok minimum (dipakai jika backend belum mengirim ai_status).
function localIndicator(i) {
  if (i.stock <= i.minStock) return { color: 'red', label: 'Perlu restock', hint: 'Stok di bawah / sama dengan minimum' }
  if (i.stock <= i.minStock * 1.5) return { color: 'amber', label: 'Mendekati minimum', hint: 'Stok mendekati batas minimum' }
  return { color: 'green', label: 'Aman', hint: 'Stok di atas batas minimum' }
}

// Status yang ditampilkan: utamakan prediksi AI, jatuh ke indikator lokal jika tidak ada.
function stockStatus(i) {
  const ai = i.aiStatus ? AI_STATUS[i.aiStatus] : null
  if (ai) return { ...ai, source: 'ai', urgent: i.aiStatus === 'Restock Priority' }
  const local = localIndicator(i)
  return { ...local, source: 'local', urgent: local.color === 'red' }
}

const percent = (c) => `${Math.round(c * 100)}%`

function StatusCell({ item }) {
  const st = stockStatus(item)
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap" title={st.hint}>
      <Badge color={st.color}>{st.label}</Badge>
      {st.source === 'ai' ? (
        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1450C8]">
          <Sparkles size={10} /> AI
        </span>
      ) : (
        <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Lokal</span>
      )}
    </div>
  )
}

function ConfidenceCell({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">-</span>
  const pct = Math.round(value * 100)
  return (
    <div className="flex items-center justify-end gap-2" title={`Keyakinan model ${percent(value)}`}>
      <div className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#1450C8]" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-semibold tabular-nums">{percent(value)}</span>
    </div>
  )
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

  const needRestock = items.filter((i) => stockStatus(i).urgent).length
  const aiCount = items.filter((i) => i.aiStatus && AI_STATUS[i.aiStatus]).length

  return (
    <div>
      <PageHeader
        title="Stok Terkini"
        subtitle="Jumlah stok saat ini beserta prediksi kondisi stok dari model AI."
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
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4 sm:max-w-2xl">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Jumlah barang</p>
              <p className="text-xl font-bold">{items.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs text-slate-500">Perlu restock</p>
              <p className={`text-xl font-bold ${needRestock ? 'text-red-600' : ''}`}>{needRestock}</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-3">
              <p className="flex items-center gap-1 text-xs text-slate-500"><Sparkles size={12} className="text-[#1450C8]" /> Diprediksi AI</p>
              <p className="text-xl font-bold">
                {aiCount}<span className="text-sm font-medium text-slate-400"> / {items.length} barang</span>
              </p>
            </div>
          </div>

          {aiCount < items.length && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
              <Info size={16} className="mt-0.5 shrink-0 text-[#1450C8]" />
              <p>
                {aiCount === 0 ? 'Prediksi AI belum tersedia dari server.' : `${items.length - aiCount} barang belum memiliki prediksi AI.`}{' '}
                Barang tersebut memakai indikator <span className="font-semibold">Lokal</span> berbasis stok minimum.
              </p>
            </div>
          )}
        </>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : items.length === 0 ? <Empty>Belum ada data barang.</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="p-3">Barang</th>
                <th className="p-3">Kategori</th>
                <th className="p-3 text-right">Stok</th>
                <th className="p-3 text-right">Minimum</th>
                <th className="p-3">Status Stok</th>
                <th className="p-3 text-right whitespace-nowrap">Keyakinan AI</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{i.name}</td>
                  <td className="p-3">{i.category}</td>
                  <td className="p-3 text-right font-semibold whitespace-nowrap">{Math.max(0, i.stock)} {i.unit || ''}</td>
                  <td className="p-3 text-right">{i.minStock}</td>
                  <td className="p-3"><StatusCell item={i} /></td>
                  <td className="p-3 text-right"><ConfidenceCell value={i.aiConfidence ?? null} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!loading && items.length > 0 && (
        <p className="mt-2 text-xs text-slate-400">
          Prediksi AI hanya membantu pemantauan dan tidak melakukan pembelian otomatis. Label "Lokal" = perhitungan sederhana stok terhadap batas minimum.
        </p>
      )}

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
