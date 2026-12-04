import { useEffect, useState } from 'react'
import { errMsg, itemsApi } from '../services/api'
import { Alert, Badge, Empty, PageHeader, Spinner } from '../components/ui'

// Indikator lokal sederhana (bukan hasil model ML).
function indicator(i) {
  if (i.stock <= i.minStock) return { color: 'red', label: 'Di bawah/sama dengan minimum' }
  if (i.stock <= i.minStock * 1.5) return { color: 'amber', label: 'Mendekati minimum' }
  return { color: 'green', label: 'Aman' }
}

export default function Stock() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    itemsApi.list().then(setItems).catch((e) => setError(errMsg(e))).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <PageHeader title="Stok Terkini" subtitle="Jumlah stok saat ini dan indikator batas minimum." />
      {error && <Alert>{error}</Alert>}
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
                    <td className="p-3 text-right font-semibold">{Math.max(0, i.stock)}</td>
                    <td className="p-3 text-right">{i.minStock}</td>
                    <td className="p-3"><Badge color={ind.color}>{ind.label}</Badge></td>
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
