import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dumbbell, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errMsg, USE_MOCK } from '../services/api'
import { Alert, Button, Field, inputCls } from '../components/ui'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (username, password) => {
    const errs = {}
    if (!username.trim()) errs.username = 'Email wajib diisi.'
    if (!password) errs.password = 'Password wajib diisi.'
    setErrors(errs)
    setServerError('')
    if (Object.keys(errs).length) return
    setLoading(true)
    try {
      await login(username.trim(), password)
      navigate('/purchases', { replace: true })
    } catch (e) {
      setServerError(errMsg(e))
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex flex-col items-center mb-6">
          <div className="rounded-full bg-indigo-100 p-3 text-indigo-700 mb-2"><Dumbbell /></div>
          <h1 className="text-xl font-bold">Gymnasyum POS</h1>
          <p className="text-sm text-slate-500">Masuk untuk melanjutkan</p>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); submit(form.username, form.password) }} className="space-y-4" noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <Field label={USE_MOCK ? "Username / Email" : "Email"} error={errors.username}>
            <input className={inputCls} value={form.username} autoComplete="username"
              onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </Field>
          <Field label="Password" error={errors.password}>
            <input type="password" className={inputCls} value={form.password} autoComplete="current-password"
              onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Button type="submit" loading={loading} className="w-full">Masuk</Button>
        </form>

        {USE_MOCK && (
          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="text-xs text-slate-500 mb-2 text-center">Akun demo (mode mock)</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" disabled={loading} onClick={() => submit('admin', 'admin123')}><ShieldCheck size={16} /> Admin</Button>
              <Button variant="ghost" disabled={loading} onClick={() => submit('staff', 'staff123')}><User size={16} /> Staff</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
