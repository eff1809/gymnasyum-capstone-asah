import { useEffect, useState } from 'react'
import { errMsg, movementsApi, purchasesApi } from '../services/api'
import { rupiah, tanggal } from '../utils/format'
import { Alert, Badge, Empty, PageHeader, Spinner } from '../components/ui'

export default function History() {
  const [tab, setTab] = useState('purchases')
  const [purchases, setPurchases] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([purchasesApi.list(), movementsApi.list()])
      .then(([p, m]) => { setPurchases(p); setMovements(m) })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false))
  }, [])

  const tabCls = (t) => `px-4 py-2 text-sm font-medium rounded-lg ${tab === t ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}`

  return (
    <div>
      <PageHeader title="Riwayat" subtitle="Transaksi pembelian dan pergerakan stok." />
      <div className="flex gap-2 mb-4">
        <button className={tabCls('purchases')} onClick={() => setTab('purchases')}>Transaksi</button>
        <button className={tabCls('movements')} onClick={() => setTab('movements')}>Pergerakan Stok</button>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : tab === 'purchases' ? (
          purchases.length === 0 ? <Empty>Belum ada transaksi.</Empty> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr><th className="p-3">Tanggal</th><th className="p-3">Barang</th><th className="p-3 text-right">Jumlah</th><th className="p-3 text-right">Total</th><th className="p-3">Pembayaran</th><th className="p-3">Pencatat</th></tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="p-3">{tanggal(p.date)}</td><td className="p-3 font-medium">{p.itemName}</td>
                    <td className="p-3 text-right">{p.quantity}</td><td className="p-3 text-right">{rupiah(p.total)}</td>
                    <td className="p-3">{p.paymentMethod}</td><td className="p-3">{p.createdBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : movements.length === 0 ? <Empty>Belum ada pergerakan stok.</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-3">Waktu</th><th className="p-3">Barang</th><th className="p-3">Jenis</th><th className="p-3 text-right">Jumlah</th><th className="p-3 text-right">Stok Sebelum</th><th className="p-3 text-right">Stok Sesudah</th><th className="p-3">Ref</th></tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="p-3">{tanggal(m.createdAt)}</td><td className="p-3 font-medium">{m.itemName}</td>
                  <td className="p-3"><Badge color={m.type === 'in' ? 'green' : 'amber'}>{m.type === 'in' ? 'Masuk' : 'Keluar'}</Badge></td>
                  <td className="p-3 text-right">{m.quantity}</td><td className="p-3 text-right">{m.stockBefore}</td>
                  <td className="p-3 text-right font-semibold">{m.stockAfter}</td><td className="p-3">{m.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
