import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Navigate, useLocation } from 'react-router-dom'
import { ArrowRight, Boxes } from 'lucide-react'
import { login } from '../api/auth'
import { Field } from '../components/common/ui'
import { useSubmit } from '../hooks/useSubmit'

export function Login() {
  useEffect(() => {
    document.title = 'Sign in | StockFlow'
  }, [])
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const { busy, error, run } = useSubmit()
  const from = location.state?.from
  if (user) return <Navigate to={from?.startsWith('/') && !from.startsWith('//') ? from : '/'} replace />
  return <main className="login"><section className="login-banner"><div className="brand"><Boxes size={29} /> StockFlow</div><h1>Sales & inventory<br />in one place.</h1><p>Track orders, manage stock and review approvals.</p></section><section className="login-form"><form onSubmit={(event) => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget)); run(() => login(values)) }}>
    <h2>Sign in</h2><p>Enter your StockFlow account details.</p><Field label="Email address" name="email" type="email" autoComplete="username" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required />
    {error && <p className="error" role="alert">{error}</p>}<button className="button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
  </form></section></main>
}
