import { useSelector } from 'react-redux'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { State } from '../components/common/ui'

export function Guard({ roles, children }) {
  const auth = useSelector((state) => state.auth)
  const location = useLocation()
  if (auth.checking) return <State loading />
  if (!auth.user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.includes(auth.user.role)) return <div className="panel"><h1>Access denied</h1><Link to="/">Back to overview</Link></div>
  return children || <Outlet />
}
