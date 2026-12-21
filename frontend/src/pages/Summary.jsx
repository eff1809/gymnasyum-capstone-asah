import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, FileText, Lightbulb, Package, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react'
import { aiApi, errMsg, itemsApi, reportsApi } from '../services/api'
import { rupiah, tanggal } from '../utils/format'
import { Alert, Button, Empty, PageHeader, Spinner } from '../components/ui'

const PERIODS = [
  { key: 'day', label: 'Harian' },
  { key: 'week', label: 'Mingguan' },
  { key: 'month', label: 'Bulanan' },
]

const periodName = (k) => PERIODS.find((p) => p.key === k)?.label ?? k

const periodLabel = (period, start) => {
  if (period === 'month') return new Date(start).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  if (period === 'week') return `Minggu mulai ${tanggal(start)}`
  return tanggal(start)
}

const jam = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

// Label transparansi sumber ringkasan (WAJIB): AI asli vs template cadangan
function SourceBadge({ result }) {
  if (result.source === 'ai') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#1450C8] px-2.5 py-0.5 text-xs font-semibold text-white">
        <Sparkles size={12} /> Ringkasan AI
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      <FileText size={12} /> Ringkasan cadangan (template)
    </span>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <Icon size={14} /> {title}
      </p>
      {children}
    </div>
  )
}

function AiSummaryCard({ result, names }) {
  const productName = (a) => a.name || names[a.productId] || `Produk ${a.productId.slice(0, 8)}`
  return (
    <div className={`rounded-xl border bg-white p-4 sm:p-5 ${result.source === 'ai' ? 'border-[#1450C8]/30' : 'border-amber-200'}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SourceBadge result={result} />
        <span className="text-xs text-slate-500">
          Periode {periodName(result.period)} · dibuat {jam(result.generatedAt)}
          {result.source === 'ai' && result.model ? ` · model ${result.model}` : ''}
        </span>
      </div>

      {result.source === 'fallback' && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>
            Ringkasan ini dibuat otomatis dari template, bukan oleh Gemini AI.
            {result.reason && <> Alasan: <span className="font-semibold">{result.reason}</span></>}
          </p>
        </div>
      )}

      <div className="space-y-4 text-sm text-slate-700">
        {result.purchaseSummary && (
          <Section icon={FileText} title="Pembelian">
            <p>{result.purchaseSummary}</p>
          </Section>
        )}
        {result.inventoryInsight && (
          <Section icon={Package} title="Kondisi stok">
            <p>{result.inventoryInsight}</p>
          </Section>
        )}
        {result.attentionProducts.length > 0 && (
          <Section icon={ShieldAlert} title="Produk perlu perhatian">
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {result.attentionProducts.map((a, idx) => (
                <li key={`${a.productId}-${idx}`} className="p-2.5">
                  <p className="font-medium text-slate-900">{productName(a)}</p>
                  {a.reason && <p className="text-xs text-slate-500">{a.reason}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {result.recommendations.length > 0 && (
          <Section icon={Lightbulb} title="Rekomendasi">
            <ul className="list-disc space-y-1 pl-5">
              {result.recommendations.map((r, idx) => <li key={idx}>{r}</li>)}
            </ul>
          </Section>
        )}
        {result.limitations.length > 0 && (
          <Section icon={AlertTriangle} title="Keterbatasan">
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
              {result.limitations.map((l, idx) => <li key={idx}>{l}</li>)}
            </ul>
          </Section>
        )}
      </div>

      <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
        Angka dihitung oleh sistem; AI hanya menjelaskan. Ringkasan ini membantu pemantauan dan tidak melakukan pembelian otomatis.
      </p>
    </div>
  )
}

export default function Summary() {
  const [period, setPeriod] = useState('day')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [ai, setAi] = useState(null)
  const [aiNames, setAiNames] = useState({})
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')
  const aiReq = useRef(0) // abaikan respons lama jika periode sudah diganti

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

  const changePeriod = (k) => {
    if (k === period) return
    aiReq.current += 1
    setPeriod(k)
    setAi(null)
    setAiError('')
    setAiLoading(false)
  }

  const generateAi = async () => {
    const req = ++aiReq.current
    setAiLoading(true)
    setAiError('')
    try {
      // Daftar barang dipakai untuk menampilkan nama produk (AI mengembalikan product_id)
      const [res, items] = await Promise.all([aiApi.summary(period), itemsApi.list().catch(() => [])])
      if (req !== aiReq.current) return
      setAiNames(Object.fromEntries(items.map((i) => [String(i.id), i.name])))
      setAi(res)
    } catch (e) {
      if (req !== aiReq.current) return
      setAiError(errMsg(e))
    }
    setAiLoading(false)
  }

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
          <button key={p.key} className={tabCls(p.key)} onClick={() => changePeriod(p.key)}>{p.label}</button>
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

      {/* ---------- Ringkasan Generative AI ---------- */}
      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1450C8]/10 text-[#1450C8]">
              <Sparkles size={18} />
            </span>
            <div>
              <p className="font-semibold">Ringkasan AI periode {periodName(period).toLowerCase()}</p>
              <p className="text-xs text-slate-500">Penjelasan singkat pembelian dan kondisi stok, dibuat oleh Gemini AI.</p>
            </div>
          </div>
          <Button onClick={generateAi} loading={aiLoading} className="w-full sm:w-auto">
            {!aiLoading && <Sparkles size={16} />} {ai ? 'Buat Ulang Ringkasan' : 'Buat Ringkasan AI'}
          </Button>
        </div>

        {aiLoading && (
          <p className="mt-3 text-xs text-slate-500">Sedang membuat ringkasan. Proses ini bisa memakan waktu hingga 1 menit.</p>
        )}
        {aiError && !aiLoading && (
          <div className="mt-3"><Alert onClose={() => setAiError('')}>{aiError}</Alert></div>
        )}
      </div>

      {ai && !aiLoading && (
        <div className="mb-4">
          <AiSummaryCard result={ai} names={aiNames} />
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
