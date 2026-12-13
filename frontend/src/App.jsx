import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { State } from './components/common/ui'
import { Layout } from './layouts/Layout'
import { Catalog } from './pages/Catalog'
import { CreateOrder } from './pages/CreateOrder'
import { HistoryPage } from './pages/HistoryPage'
import { Login } from './pages/Login'
import { OrderDetails } from './pages/OrderDetails'
import { Orders } from './pages/Orders'
import { SettingsPage } from './pages/SettingsPage'
import { Guard } from './routes/Guard'

const Dashboard = lazy(() => import('./pages/Dashboard'))

const admin = ['admin']
const manager = ['manager']
const sales = ['sales executive']

export function App() {
  return <Routes><Route path="/login" element={<Login />} /><Route element={<Guard />}><Route element={<Layout />}>
    <Route index element={<Suspense fallback={<State loading />}><Dashboard /></Suspense>} /><Route path="products" element={<Catalog key="products" kind="products" />} /><Route path="customers" element={<Catalog key="customers" kind="customers" />} />
    <Route path="inventory" element={<Guard roles={admin}><Catalog key="inventory" kind="inventory" /></Guard>} /><Route path="history" element={<Guard roles={admin}><HistoryPage /></Guard>} />
    <Route path="orders" element={<Orders />} /><Route path="orders/new" element={<Guard roles={sales}><CreateOrder /></Guard>} /><Route path="orders/:id" element={<OrderDetails />} />
    <Route path="approvals" element={<Guard roles={manager}><Orders approvals /></Guard>} /><Route path="users" element={<Guard roles={admin}><Catalog key="users" kind="users" /></Guard>} /><Route path="settings" element={<Guard roles={admin}><SettingsPage /></Guard>} />
    <Route path="*" element={<div className="panel"><h1>Page not found</h1><Link to="/">Back to overview</Link></div>} />
  </Route></Route></Routes>
}
