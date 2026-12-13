import { Suspense, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Boxes, ChevronRight, ClipboardCheck, History, LayoutDashboard, LogOut, Menu, Package, PanelLeftClose, Settings, ShoppingCart, Users, Warehouse } from 'lucide-react'
import { State } from '../components/common/ui'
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
  const logoutDialog = useRef(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const content = useRef(null)
  const menu = useRef(null)
  const sidebar = useRef(null)
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 900px)')
    const close = () => setOpen(false)
    const escape = (event) => {
      if (event.key === 'Escape') close()
    }
    sidebar.current.querySelector('a.active, nav a')?.focus()
    desktop.addEventListener('change', close)
    document.addEventListener('keydown', escape)
    const trigger = menu.current
    return () => {
      desktop.removeEventListener('change', close)
      document.removeEventListener('keydown', escape)
      if (!desktop.matches) trigger?.focus()
    }
  }, [open])
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const previousPath = useRef(location.pathname)
  const navigate = useNavigate()
  const title = navigation.find(([path]) => path === location.pathname)?.[1] || (location.pathname === '/orders/new' ? 'Create order' : /^\/orders\/\d+$/.test(location.pathname) ? 'Order details' : 'Page not found')
  useEffect(() => {
    document.title = title + ' | StockFlow'
    if (previousPath.current === location.pathname) return
    previousPath.current = location.pathname
    content.current.focus({ preventScroll: true })
    document.documentElement.scrollTop = 0
  }, [location.pathname, title])

  function navigateSidebar(event) {
    const links = Array.from(event.currentTarget.querySelectorAll('a'))
    const index = links.indexOf(event.target)
    const positions = { ArrowDown: (index + 1) % links.length, ArrowUp: (index + links.length - 1) % links.length, Home: 0, End: links.length - 1 }
    if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(positions, event.key)) return
    event.preventDefault()
    links[positions[event.key]].focus()
  }

  async function logout() {
    setLoggingOut(true)
    try { await api.post('/auth/logout') } finally { clear(); navigate('/login', { replace: true }) }
  }
  return <div className={`layout ${collapsed ? 'collapsed' : ''}`}>
    {!open && <a className="skip-link" href="#main-content">Skip to content</a>}
    {open && <button className="overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside ref={sidebar} id="sidebar" className={`sidebar ${open ? 'open' : ''}`}><Link aria-label="StockFlow" className="brand" to="/" onClick={() => setOpen(false)}><Boxes size={27} /><span>StockFlow</span></Link>
      <nav aria-label="Main navigation" onKeyDown={navigateSidebar}>{navigation.filter(([, , , roles]) => !roles || roles.includes(user.role)).map(([path, label, Icon]) => <NavLink aria-label={label} title={label} key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon size={19} /><span>{label}</span></NavLink>)}</nav>
      <button aria-controls="sidebar" aria-expanded={!collapsed} className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><PanelLeftClose size={18} /><span>Collapse sidebar</span></button>
    </aside>
    <div className="workspace" inert={open}><header className="topbar"><button ref={menu} aria-controls="sidebar" className="icon mobile-menu" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(!open)}><Menu size={22} /></button><div className="breadcrumb"><Link to="/">Workspace</Link><ChevronRight size={15} /><strong>{title}</strong></div><div className="profile"><span className="avatar">{user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><small>{user.role}</small></div>
        <button className="icon" onClick={() => logoutDialog.current.showModal()} aria-haspopup="dialog" aria-label="Sign out" title="Sign out">
          <LogOut size={19} />
        </button>
        <dialog ref={logoutDialog} className="logout-dialog" aria-labelledby="logout-title" closedby={loggingOut ? 'none' : 'any'} onCancel={(event) => { if (loggingOut) event.preventDefault() }}>
          <h2 id="logout-title">Log out of StockFlow?</h2>
          <p>You will need to sign in again to access your workspace.</p>
          <div className="actions">
            <button className="button cancel" disabled={loggingOut} onClick={() => logoutDialog.current.close()}>Cancel</button>
            <button className="button secondary" disabled={loggingOut} onClick={logout}>
              <LogOut size={16} />{loggingOut ? 'Logging out...' : 'Log out'}
            </button>
          </div>
        </dialog>
      </div></header><main ref={content} id="main-content" tabIndex={-1} aria-label={title} className="content">
        <Suspense fallback={<State loading />}><Outlet /></Suspense>
      </main></div>
  </div>
}
