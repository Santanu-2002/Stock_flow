import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { AlertTriangle, Boxes, ChartNoAxesCombined, CircleCheck, CircleX, ClipboardCheck, IndianRupee, Layers, Package, ShoppingCart, Users } from 'lucide-react'
import { Field, State, Table } from '../components/common/ui'
import { Chart } from '../components/dashboard/Chart'
import { orderColumns } from '../components/orders/orderColumns'
import { useData } from '../hooks/useData'
import { money, number } from '../utils/format'

const indicators = [
  ['revenue', 'Sales revenue', IndianRupee], ['orders', 'Total orders', ShoppingCart],
  ['completed', 'Completed orders', CircleCheck], ['pending', 'Pending approvals', ClipboardCheck],
  ['rejected', 'Rejected orders', CircleX], ['customers', 'Customers', Users], ['products', 'Products', Package],
  ['units', 'Units in stock', Boxes], ['low_stock', 'Low-stock products', AlertTriangle],
]

export default function Dashboard() {
  const user = useSelector((state) => state.auth.user)
  const [filters, setFilters] = useState({})
  const [customerQuery, setCustomerQuery] = useState('')
  const [customerPage, setCustomerPage] = useState(1)
  const [customerName, setCustomerName] = useState('')
  const [categories, setCategories] = useState([])
  const customers = useData('/customers', { q: customerQuery, page: customerPage, size: 20 })
  const result = useData('/dashboard', filters)
  const data = result.data
  const customerRows = customers.data?.items || []
  function apply(event) {
    event.preventDefault()
    if (data) setCategories(data.category_options)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setCustomerName(customerRows.find((row) => String(row.id) === values.customer_id)?.name || customerName)
    setFilters(values)
  }
  return <><section className="hero"><div><p className="hero-label"><ChartNoAxesCombined size={16} /> Sales & inventory analytics</p><h1>Business overview</h1><p>Track sales, orders and stock across your workspace.</p></div><div className="hero-icon" aria-hidden="true"><Layers size={125} strokeWidth={.75} /></div></section>
    <form className="panel dashboard-filters" onSubmit={apply}><Field label="From" type="date" name="start" /><Field label="To" type="date" name="end" />
      <Field label="Category"><select name="category"><option value="">All categories</option>{(data?.category_options || categories).map((item) => <option key={item}>{item}</option>)}</select></Field>
      <Field label="Find customer"><input value={customerQuery} placeholder="Name or company" onChange={(event) => { setCustomerQuery(event.target.value); setCustomerPage(1) }} /></Field>
      <Field label="Customer"><select name="customer_id" key={JSON.stringify(filters)} defaultValue={filters.customer_id || ''}><option value="">All customers</option>
      {filters.customer_id && !customerRows.some((row) => String(row.id) === filters.customer_id) && <option value={filters.customer_id}>{customerName}</option>}
      {customerRows.map((row) => <option value={row.id} key={row.id}>{row.name}</option>)}</select></Field>
      {customers.data?.total > 20 && <div className="row-actions"><button type="button" className="text-button" disabled={customerPage === 1} onClick={() => setCustomerPage(customerPage - 1)}>Previous customers</button><button type="button" className="text-button" disabled={customerPage * 20 >= customers.data.total} onClick={() => setCustomerPage(customerPage + 1)}>Next customers</button></div>}
      <button className="button">Apply filters</button>
    </form>
    <State {...result}>{data && <><div className="metrics">{indicators.filter(([key]) => data.metrics[key] != null).map(([key, label, Icon]) => <article className="metric" key={key}><span className={`metric-icon ${['rejected', 'low_stock'].includes(key) ? 'warning' : ''}`}><Icon size={19} /></span><span>{label}</span><strong>{key === 'revenue' ? money(data.metrics[key]) : number(data.metrics[key])}</strong></article>)}</div>
      <div className="charts primary-charts"><Chart title="Sales over time" subtitle="Revenue from completed orders" rows={data.timeline} kind="sales" /><Chart title="Order status" subtitle="Orders by current status" rows={data.statuses} kind="status" /></div>
      <div className="charts"><Chart title="Category sales" subtitle="Completed revenue by product category" rows={data.categories} kind="category" /><Chart title="Top-selling products" subtitle="Products ranked by units sold" rows={data.top} kind="top" /></div>
      <section className="panel"><div className="section-heading"><h2>Recent orders</h2><Link className="text-button" to="/orders">View orders</Link></div><Table rows={data.recent} columns={orderColumns} empty="No orders for the selected filters." /></section>
      <section className="panel"><div className="section-heading"><h2>Pending approvals</h2>{user.role === 'manager' && <Link className="text-button" to="/approvals">Review approvals</Link>}</div><Table rows={data.approvals} columns={orderColumns} empty="No orders awaiting approval." /></section>
      {data.metrics.low_stock != null && <section className="panel"><div className="section-heading"><h2>Low-stock products</h2>{user.role === 'admin' && <Link className="text-button" to="/inventory">View inventory</Link>}</div><Table rows={data.low} columns={[[ 'Product', 'name'], ['In stock', 'quantity'], ['Minimum stock', 'minimum']]} empty="No products at or below minimum stock." /></section>}
    </>}</State>
  </>
}
