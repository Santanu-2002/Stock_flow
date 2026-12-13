import { lazy } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from './layouts/Layout'
import { Login } from './pages/Login'
import { Guard } from './routes/Guard'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Catalog = lazy(() => import('./pages/Catalog').then(module => ({ default: module.Catalog })))
const CreateOrder = lazy(() => import('./pages/CreateOrder').then(module => ({ default: module.CreateOrder })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then(module => ({ default: module.HistoryPage })))
const OrderDetails = lazy(() => import('./pages/OrderDetails').then(module => ({ default: module.OrderDetails })))
const Orders = lazy(() => import('./pages/Orders').then(module => ({ default: module.Orders })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(module => ({ default: module.SettingsPage })))

const admin = ['admin']
const manager = ['manager']
const sales = ['sales executive']

export function App() {
  return <Routes><Route path="/login" element={<Login />} /><Route element={<Guard />}><Route element={<Layout />}>
    <Route index element={<Dashboard />} /><Route path="products" element={<Catalog key="products" kind="products" />} /><Route path="customers" element={<Catalog key="customers" kind="customers" />} />
    <Route path="inventory" element={<Guard roles={admin}><Catalog key="inventory" kind="inventory" /></Guard>} /><Route path="history" element={<Guard roles={admin}><HistoryPage /></Guard>} />
    <Route path="orders" element={<Orders />} /><Route path="orders/new" element={<Guard roles={sales}><CreateOrder /></Guard>} /><Route path="orders/:id" element={<OrderDetails />} />
    <Route path="approvals" element={<Guard roles={manager}><Orders approvals /></Guard>} /><Route path="users" element={<Guard roles={admin}><Catalog key="users" kind="users" /></Guard>} /><Route path="settings" element={<Guard roles={admin}><SettingsPage /></Guard>} />
    <Route path="*" element={<div className="panel"><h1>Page not found</h1><Link to="/">Back to overview</Link></div>} />
  </Route></Route></Routes>
}
