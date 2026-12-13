import { lazy, Suspense, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { AlertTriangle, Boxes, ChartNoAxesCombined, CircleCheck, CircleX, ClipboardCheck, IndianRupee, Layers, Package, Receipt, ShoppingCart, Users } from 'lucide-react'
import { Field, State, Table } from '../components/common/ui'
import { orderColumns } from '../components/orders/orderColumns'
import { useData } from '../hooks/useData'
import { money, number } from '../utils/format'

const Chart = lazy(() => import('../components/dashboard/Chart').then(module => ({ default: module.Chart })))

const indicators = [
  ['revenue', 'Sales revenue', IndianRupee], ['orders', 'Total orders', ShoppingCart],
  ['average_order_value', 'Average order value', Receipt], ['completed', 'Completed orders', CircleCheck], ['pending', 'Pending approvals', ClipboardCheck],
  ['rejected', 'Rejected orders', CircleX], ['customers', 'Customers', Users], ['products', 'Products', Package],
  ['units', 'Units in stock', Boxes], ['low_stock', 'Low-stock products', AlertTriangle],
]

function initialPeriod() {
  const today = new Date()
  const end = today.toISOString().slice(0, 10)
  today.setUTCDate(today.getUTCDate() - 29)
  return { start: today.toISOString().slice(0, 10), end }
}

function periodLabel({ start, end }) {
  if (!start && !end) return 'All time'
  if (!start) return 'Through ' + end
  if (!end) return 'From ' + start
  return start + ' to ' + end
}

function Metrics({ metrics, period, comparison }) {
  return <>
    <p className="period-label">
      <b>{periodLabel(period)}</b>
      {comparison ? ' compared with ' + periodLabel(comparison) : ' - Select both dates for a comparison.'}
    </p>
    <div className="metrics">
      {indicators.filter(([key]) => metrics[key] != null).map(([key, label, Icon]) => {
        const format = ['revenue', 'average_order_value'].includes(key) ? money : number
        const growth = comparison?.[key + '_growth']
        const direction = growth === null || growth > 0 ? 'up' : growth < 0 ? 'down' : ''
        return <article className="metric" key={key}>
          <span className={`metric-icon ${['rejected', 'low_stock'].includes(key) ? 'warning' : ''}`}><Icon size={19} /></span>
          <span>{label}</span>
          <strong>{format(metrics[key])}</strong>
          {growth !== undefined && <div className="metric-comparison">
            <b className={`growth ${direction}`}>{growth === null ? 'New' : (growth > 0 ? '+' : '') + growth + '%'}</b>
            <span>vs {format(comparison[key])}</span>
          </div>}
          {key === 'average_order_value' && <small>Per completed order</small>}
        </article>
      })}
    </div>
  </>
}

export default function Dashboard() {
  const user = useSelector((state) => state.auth.user)
  const [filters, setFilters] = useState(initialPeriod)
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
    setFilters({ ...values, all_time: !values.start && !values.end })
  }
  return <><section className="hero"><div><p className="hero-label"><ChartNoAxesCombined size={16} /> Sales & inventory analytics</p><h1>Business overview</h1><p>Track sales, orders and stock across your workspace.</p></div><div className="hero-icon" aria-hidden="true"><Layers size={125} strokeWidth={.75} /></div></section>
    <form className="panel dashboard-filters" onSubmit={apply}><Field label="From" type="date" name="start" defaultValue={filters.start} /><Field label="To" type="date" name="end" defaultValue={filters.end} />
      <Field label="Category"><select name="category"><option value="">All categories</option>{(data?.category_options || categories).map((item) => <option key={item}>{item}</option>)}</select></Field>
      <Field label="Find customer"><input value={customerQuery} placeholder="Name or company" onChange={(event) => { setCustomerQuery(event.target.value); setCustomerPage(1) }} /></Field>
      <Field label="Customer"><select name="customer_id" key={JSON.stringify(filters)} defaultValue={filters.customer_id || ''}><option value="">All customers</option>
      {filters.customer_id && !customerRows.some((row) => String(row.id) === filters.customer_id) && <option value={filters.customer_id}>{customerName}</option>}
      {customerRows.map((row) => <option value={row.id} key={row.id}>{row.name}</option>)}</select></Field>
      {customers.data?.total > 20 && <div className="row-actions"><button type="button" className="text-button" disabled={customerPage === 1} onClick={() => setCustomerPage(customerPage - 1)}>Previous customers</button><button type="button" className="text-button" disabled={customerPage * 20 >= customers.data.total} onClick={() => setCustomerPage(customerPage + 1)}>Next customers</button></div>}
      <button className="button">Apply filters</button>
    </form>
    <State {...result}>{data && <><Metrics metrics={data.metrics} period={data.period} comparison={data.comparison} />
      <Suspense fallback={<section className="panel chart-placeholder"><State loading /></section>}>
        <div className="charts primary-charts"><Chart title="Sales over time" subtitle="Revenue from completed orders" rows={data.timeline} kind="sales" /><Chart title="Order status" subtitle="Orders by current status" rows={data.statuses} kind="status" /></div>
        <div className="charts"><Chart title="Category sales" subtitle="Completed revenue by product category" rows={data.categories} kind="category" /><Chart title="Top-selling products" subtitle="Products ranked by units sold" rows={data.top} kind="top" /></div>
      </Suspense>
      <section className="panel"><div className="section-heading"><h2>Recent orders</h2><Link className="text-button" to="/orders">View orders</Link></div><Table rows={data.recent} columns={orderColumns} empty="No orders for the selected filters." /></section>
      <section className="panel"><div className="section-heading"><h2>Pending approvals</h2>{user.role === 'manager' && <Link className="text-button" to="/approvals">Review approvals</Link>}</div><Table rows={data.approvals} columns={orderColumns} empty="No orders awaiting approval." /></section>
      {data.metrics.low_stock != null && <section className="panel"><div className="section-heading"><h2>Low-stock products</h2>{user.role === 'admin' && <Link className="text-button" to="/inventory">View inventory</Link>}</div><Table rows={data.low} columns={[[ 'Product', 'name'], ['In stock', 'quantity'], ['Minimum stock', 'minimum']]} empty="No products at or below minimum stock." /></section>}
    </>}</State>
  </>
}
