import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { errMsg, paymentsApi } from '../services/api'
import { Alert, Badge, Button, Empty, PageHeader, Spinner, inputCls } from '../components/ui'

export default function PaymentMethods() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try { setList(await paymentsApi.list()) } catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (fn, okText) => {
    setBusy(true)
    try { await fn(); setMsg(okText ? { type: 'success', text: okText } : null); await load() }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }) }
    setBusy(false)
  }

  const add = (e) => {
    e.preventDefault()
    if (!name.trim()) return setMsg({ type: 'error', text: 'Nama metode pembayaran wajib diisi.' })
    run(async () => { await paymentsApi.create({ name }); setName('') }, 'Metode pembayaran ditambahkan.')
  }

  return (
    <div>
      <PageHeader title="Metode Pembayaran" subtitle="Metode hanya dicatat (tanpa payment gateway)." />
      {msg && <div className="mb-4"><Alert type={msg.type} onClose={() => setMsg(null)}>{msg.text}</Alert></div>}

      <form onSubmit={add} className="flex gap-2 mb-4">
        <input className={inputCls} placeholder="Contoh: E-Wallet" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" loading={busy}><Plus size={16} /> Tambah</Button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white">
        {loading ? <Spinner /> : list.length === 0 ? <Empty>Belum ada metode pembayaran.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {list.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 p-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{p.name}</span>
                  <Badge color={p.active ? 'green' : 'slate'}>{p.active ? 'Aktif' : 'Nonaktif'}</Badge>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" className="!px-3 !py-1" disabled={busy} onClick={() => run(() => paymentsApi.toggle(p.id))}>
                    {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                  <Button variant="danger" className="!px-2 !py-1" disabled={busy} aria-label={`Hapus ${p.name}`}
                    onClick={() => window.confirm(`Hapus metode "${p.name}"?`) && run(() => paymentsApi.remove(p.id), 'Metode pembayaran dihapus.')}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
