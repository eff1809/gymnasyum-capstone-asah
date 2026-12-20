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

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden md:flex md:w-60 flex-col border-r border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 text-indigo-700 font-bold text-lg mb-6">
          <Dumbbell /> Gymnasyum POS
        </div>
        <nav className="flex-1 space-y-1">
          {visible.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={link}><Icon size={18} /> {label}</NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <div className="md:hidden flex items-center gap-2 font-bold text-indigo-700"><Dumbbell size={20} /> Gymnasyum</div>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-right">
              <span className="block font-medium leading-tight">{user.name}</span>
              <span className="block text-xs text-slate-500 capitalize">{user.role}</span>
            </span>
            <button
              onClick={() => { logout(); navigate('/login', { replace: true }) }}
              className="rounded-lg border border-slate-300 p-2 hover:bg-slate-100"
              aria-label="Keluar"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <main className="p-4 pb-24 md:p-6 md:pb-6 max-w-6xl"><Outlet /></main>
      </div>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex border-t border-slate-200 bg-white">
        {visible.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `flex-1 flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}
          >
            <Icon size={20} /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
