import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Items from './pages/Items.jsx'
import PaymentMethods from './pages/PaymentMethods.jsx'
import Purchase from './pages/Purchase.jsx'
import Stock from './pages/Stock.jsx'
import History from './pages/History.jsx'
import Summary from './pages/Summary.jsx'
import { useAuth } from './context/AuthContext.jsx'

function Forbidden() {
  return (
    <div className="text-center py-20">
      <h1 className="text-2xl font-bold">403 - Akses Ditolak</h1>
      <p className="text-slate-500 mt-2">Halaman ini hanya untuk Admin.</p>
    </div>
  )
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/purchases" replace /> : <Login />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/purchases" element={<Purchase />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/history" element={<History />} />
        <Route path="/summary" element={<Summary />} />
        <Route path="/forbidden" element={<Forbidden />} />
        <Route path="/items" element={<ProtectedRoute roles={['admin']}><Items /></ProtectedRoute>} />
        <Route path="/payment-methods" element={<ProtectedRoute roles={['admin']}><PaymentMethods /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/purchases' : '/login'} replace />} />
    </Routes>
  )
}
