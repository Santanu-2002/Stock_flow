import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Boxes, ChevronRight, ClipboardCheck, History, LayoutDashboard, LogOut, Menu, Package, PanelLeftClose, Settings, ShoppingCart, Users, Warehouse } from 'lucide-react'
import { api, clear } from '../api/client'

const admin = ['admin']
const manager = ['manager']

const navigation = [
  ['/', 'Overview', LayoutDashboard], ['/orders', 'Sales orders', ShoppingCart],
  ['/approvals', 'Approvals', ClipboardCheck, manager], ['/products', 'Products', Package],
  ['/customers', 'Customers', Users], ['/inventory', 'Inventory', Warehouse, admin],
  ['/history', 'Stock history', History, admin], ['/users', 'Users', Users, admin],
  ['/settings', 'Settings', Settings, admin],
]

export function Layout() {
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const navigate = useNavigate()
  const title = navigation.find(([path]) => path === location.pathname)?.[1] || (location.pathname === '/orders/new' ? 'Create order' : /^\/orders\/\d+$/.test(location.pathname) ? 'Order details' : 'Page not found')
  async function logout() {
    try { await api.post('/auth/logout') } finally { clear(); navigate('/login', { replace: true }) }
  }
  return <div className={`layout ${collapsed ? 'collapsed' : ''}`}>
    {open && <button className="overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? 'open' : ''}`}><Link className="brand" to="/" onClick={() => setOpen(false)}><Boxes size={27} /><span>StockFlow</span></Link>
      <nav aria-label="Main navigation">{navigation.filter(([, , , roles]) => !roles || roles.includes(user.role)).map(([path, label, Icon]) => <NavLink title={label} key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon size={19} /><span>{label}</span></NavLink>)}</nav>
      <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><PanelLeftClose size={18} /><span>Collapse sidebar</span></button>
    </aside>
    <div className="workspace"><header className="topbar"><button className="icon mobile-menu" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(!open)}><Menu size={22} /></button><div className="breadcrumb"><Link to="/">Workspace</Link><ChevronRight size={15} /><strong>{title}</strong></div><div className="profile"><span className="avatar">{user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><small>{user.role}</small></div><button className="icon" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={19} /></button></div></header><main className="content"><Outlet /></main></div>
  </div>
}
