import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react'

export const Spinner = ({ label = 'Memuat...' }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
    <Loader2 className="animate-spin" size={18} /> {label}
  </div>
)

const variants = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
  ghost: 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}
export const Button = ({ variant = 'primary', loading, children, className = '', ...p }) => (
  <button
    {...p}
    disabled={p.disabled || loading}
    className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
  >
    {loading && <Loader2 className="animate-spin" size={16} />} {children}
  </button>
)

export const Field = ({ label, error, children }) => (
  <label className="block">
    <span className="block text-sm font-medium mb-1">{label}</span>
    {children}
    {error && <span className="block text-xs text-red-600 mt-1">{error}</span>}
  </label>
)

export const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100'

export const Alert = ({ type = 'error', children, onClose }) => {
  const ok = type === 'success'
  const info = type === 'info'
  const cls = ok ? 'bg-green-50 text-green-800 border-green-200' : info ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-red-50 text-red-800 border-red-200'
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${cls}`}>
      {ok ? <CheckCircle2 size={18} /> : info ? <Loader2 size={18} className="animate-spin" /> : <AlertCircle size={18} />}
      <div className="flex-1">{children}</div>
      {onClose && <button onClick={onClose} aria-label="Tutup"><X size={16} /></button>}
    </div>
  )
}

const badgeColors = { green: 'bg-green-100 text-green-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700', slate: 'bg-slate-200 text-slate-600' }
export const Badge = ({ color = 'slate', children }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeColors[color]}`}>{children}</span>
)

export const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
    <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button onClick={onClose} aria-label="Tutup"><X /></button>
      </div>
      {children}
    </div>
  </div>
)

export const PageHeader = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
    <div>
      <h1 className="text-xl font-bold">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
    </div>
    {action}
  </div>
)

export const Empty = ({ children }) => <p className="py-10 text-center text-sm text-slate-500">{children}</p>
