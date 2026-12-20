import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { BarChart3, Boxes, CreditCard, Dumbbell, History, LogOut, Package, ShoppingCart } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const menus = [
  { to: '/purchases', label: 'Pembelian', icon: ShoppingCart },
  { to: '/stock', label: 'Stok', icon: Boxes },
  { to: '/history', label: 'Riwayat', icon: History },
  { to: '/summary', label: 'Ringkasan', icon: BarChart3, admin: true },
  { to: '/items', label: 'Barang', icon: Package, admin: true },
  { to: '/payment-methods', label: 'Pembayaran', icon: CreditCard, admin: true },
]

export default function Layout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const visible = menus.filter((m) => !m.admin || isAdmin)
  const doLogout = () => { logout(); navigate('/login', { replace: true }) }
  const initial = String(user?.name || '?').trim().charAt(0).toUpperCase()

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-[#1450C8] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <div className="min-h-screen bg-[#F4F6F9] lg:flex">
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:sticky lg:top-0 lg:h-screen">
        <div className="mb-8 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1450C8] text-white"><Dumbbell size={20} /></span>
          <span>
            <span className="block text-base font-bold text-slate-900 leading-tight">Gymnasyum</span>
            <span className="block text-xs text-slate-500">Point of Sale</span>
          </span>
        </div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Menu</p>
        <nav className="flex-1 space-y-1">
          {visible.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={link}><Icon size={18} /> {label}</NavLink>
          ))}
        </nav>
        <button onClick={doLogout} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600">
          <LogOut size={18} /> Keluar
        </button>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <div className="lg:hidden flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1450C8] text-white"><Dumbbell size={16} /></span>
            <span className="font-bold text-slate-900">Gymnasyum POS</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden sm:block text-right">
              <span className="block text-sm font-semibold text-slate-900 leading-tight">{user.name}</span>
              <span className="block text-xs text-slate-500 capitalize">{user.role}</span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-[#1450C8]">{initial}</span>
            <button onClick={doLogout} className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" aria-label="Keluar">
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl p-4 pb-28 sm:p-6 lg:p-8 lg:pb-8"><Outlet /></main>
      </div>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 flex border-t border-slate-200 bg-white px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_3px_rgba(0,0,0,0.04)]">
        {visible.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `flex-1 flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-[#1450C8]' : 'text-slate-500'}`}
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${isActive ? 'bg-blue-50' : ''}`}><Icon size={20} /></span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
