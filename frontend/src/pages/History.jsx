import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { errMsg, movementsApi, purchasesApi } from '../services/api'
import { rupiah, tanggal } from '../utils/format'
import { Alert, Badge, Button, Empty, PageHeader, Spinner } from '../components/ui'

const MOVE_LABEL = {
  INITIAL: { color: 'slate', label: 'Stok awal' },
  IN: { color: 'green', label: 'Masuk' },
  OUT: { color: 'amber', label: 'Keluar' },
  ADJUSTMENT: { color: 'slate', label: 'Penyesuaian' },
}
const moveBadge = (m) => MOVE_LABEL[m.rawType] || (m.type === 'in' ? MOVE_LABEL.IN : MOVE_LABEL.OUT)

const STATUS = {
  COMPLETED: { color: 'green', label: 'Selesai' },
  PENDING: { color: 'amber', label: 'Diproses' },
  CANCELLED: { color: 'red', label: 'Dibatalkan' },
}

export default function History() {
  const [tab, setTab] = useState('purchases')
  const [purchases, setPurchases] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [p, m] = await Promise.all([purchasesApi.list(), movementsApi.list()])
      setPurchases(p)
      setMovements(m)
    } catch (e) {
      setError(errMsg(e))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const tabCls = (t) => `px-4 py-2 text-sm font-medium rounded-lg ${tab === t ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}`
  const totalCompleted = purchases.filter((p) => !p.status || p.status === 'COMPLETED').reduce((s, p) => s + p.total, 0)

  return (
    <div>
      <PageHeader
        title="Riwayat"
        subtitle="Transaksi pembelian dan pergerakan stok."
        action={<Button variant="ghost" onClick={() => { setLoading(true); load() }}><RefreshCw size={16} /> Muat ulang</Button>}
      />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button className={tabCls('purchases')} onClick={() => setTab('purchases')}>Transaksi ({purchases.length})</button>
        <button className={tabCls('movements')} onClick={() => setTab('movements')}>Pergerakan Stok ({movements.length})</button>
        {tab === 'purchases' && purchases.length > 0 && (
          <span className="ml-auto text-sm text-slate-500">Total selesai: <b className="text-slate-800">{rupiah(totalCompleted)}</b></span>
        )}
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : tab === 'purchases' ? (
          purchases.length === 0 ? <Empty>Belum ada transaksi.</Empty> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr><th className="p-3">Tanggal</th><th className="p-3">No.</th><th className="p-3">Barang</th><th className="p-3 text-right">Jumlah</th><th className="p-3 text-right">Total</th><th className="p-3">Pembayaran</th><th className="p-3">Status</th><th className="p-3">Pencatat</th></tr>
              </thead>
              <tbody>
                {purchases.map((p) => {
                  const st = STATUS[p.status] || STATUS.COMPLETED
                  return (
                    <tr key={p.id} className="border-t border-slate-100">
                      <td className="p-3 whitespace-nowrap">{tanggal(p.date)}</td>
                      <td className="p-3 text-xs text-slate-500 whitespace-nowrap">{p.number || `#${p.id}`}</td>
                      <td className="p-3 font-medium">{p.itemName}</td>
                      <td className="p-3 text-right">{p.quantity}</td>
                      <td className="p-3 text-right whitespace-nowrap">{rupiah(p.total)}</td>
                      <td className="p-3">{p.paymentMethod}</td>
                      <td className="p-3"><Badge color={st.color}>{st.label}</Badge></td>
                      <td className="p-3">{p.createdBy}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )
        ) : movements.length === 0 ? <Empty>Belum ada pergerakan stok.</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-3">Waktu</th><th className="p-3">Barang</th><th className="p-3">Jenis</th><th className="p-3 text-right">Jumlah</th><th className="p-3 text-right">Stok Sebelum</th><th className="p-3 text-right">Stok Sesudah</th><th className="p-3">Keterangan</th></tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const b = moveBadge(m)
                return (
                  <tr key={m.id} className="border-t border-slate-100">
                    <td className="p-3 whitespace-nowrap">{tanggal(m.createdAt)}</td>
                    <td className="p-3 font-medium">{m.itemName}</td>
                    <td className="p-3"><Badge color={b.color}>{b.label}</Badge></td>
                    <td className="p-3 text-right">{m.quantity}</td>
                    <td className="p-3 text-right">{m.stockBefore}</td>
                    <td className="p-3 text-right font-semibold">{m.stockAfter}</td>
                    <td className="p-3 text-slate-600">{m.reference}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
