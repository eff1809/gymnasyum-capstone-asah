import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { errMsg, reportsApi } from '../services/api'
import { rupiah, tanggal } from '../utils/format'
import { Alert, Button, Empty, PageHeader, Spinner } from '../components/ui'

const PERIODS = [
  { key: 'day', label: 'Harian' },
  { key: 'week', label: 'Mingguan' },
  { key: 'month', label: 'Bulanan' },
]

const periodLabel = (period, start) => {
  if (period === 'month') return new Date(start).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  if (period === 'week') return `Minggu mulai ${tanggal(start)}`
  return tanggal(start)
}

export default function Summary() {
  const [period, setPeriod] = useState('day')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (p) => {
    setLoading(true)
    setError('')
    try {
      setData(await reportsApi.purchaseSummary(p))
    } catch (e) {
      setError(errMsg(e))
      setData(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load(period)
  }, [load, period])

  const rows = data?.items || []
  const tabCls = (k) => `px-4 py-2 text-sm font-medium rounded-lg ${period === k ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}`

  return (
    <div>
      <PageHeader
        title="Ringkasan Pembelian"
        subtitle="Total pembelian berstatus selesai per periode."
        action={<Button variant="ghost" onClick={() => load(period)}><RefreshCw size={16} /> Muat ulang</Button>}
      />
      <div className="flex flex-wrap gap-2 mb-4">
        {PERIODS.map((p) => (
          <button key={p.key} className={tabCls(p.key)} onClick={() => setPeriod(p.key)}>{p.label}</button>
        ))}
      </div>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      {!loading && data && (
        <div className="grid grid-cols-2 gap-3 mb-4 sm:max-w-md">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs text-slate-500">Jumlah transaksi</p>
            <p className="text-xl font-bold">{data.total_transactions}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs text-slate-500">Total pembelian</p>
            <p className="text-xl font-bold">{rupiah(data.grand_total_amount)}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? <Spinner /> : rows.length === 0 ? <Empty>Belum ada data untuk periode ini.</Empty> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="p-3">Periode</th><th className="p-3 text-right">Transaksi</th><th className="p-3 text-right">Total</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.period_start} className="border-t border-slate-100">
                  <td className="p-3 font-medium">{periodLabel(period, r.period_start)}</td>
                  <td className="p-3 text-right">{r.total_transactions}</td>
                  <td className="p-3 text-right font-semibold">{rupiah(r.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
