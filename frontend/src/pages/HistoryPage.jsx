import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { Field, Heading, Pager, State, Table } from '../components/common/ui'
import { useData } from '../hooks/useData'

const types = { in: 'Stock in', out: 'Stock out', sale: 'Sale', unchanged: 'No change' }
const columns = [
  ['Date (UTC)', row => row.created_at.slice(0, 10)],
  ['Product', 'name'], ['SKU', 'sku'], ['Category', 'category'],
  ['Movement', row => types[row.movement_type]],
  ['Change', row => row.change > 0 ? '+' + row.change : row.change],
  ['Balance', 'balance'], ['Reason', 'reason'],
]

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({})
  const products = useData('/inventory/history/products')
  const categories = [...new Set(products.data?.map(product => product.category))].sort()
  const result = useData('/inventory/history', { ...filters, page })

  function apply(event) {
    event.preventDefault()
    setFilters(Object.fromEntries(new FormData(event.currentTarget)))
    setPage(1)
  }

  return <>
    <Heading title="Stock history" description="Review stock adjustments and deductions from completed sales." action={<Link className="button secondary" to="/inventory">Inventory</Link>} />
    <section className="panel">
      <form className="dashboard-filters history-filters" onSubmit={apply} onReset={() => { setFilters({}); setPage(1) }}>
        <Field label="From (UTC)" name="start" type="date" />
        <Field label="To (UTC)" name="end" type="date" />
        <Field label="Product">
          <select name="product_id">
            <option value="">All products</option>
            {products.data?.map(product => <option key={product.id} value={product.id}>{product.name} ({product.sku})</option>)}
          </select>
        </Field>
        <Field label="Category">
          <select name="category">
            <option value="">All categories</option>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </Field>
        <Field label="Movement type">
          <select name="movement_type">
            <option value="">All types</option>
            {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <button className="button">Apply filters</button>
        <button className="button secondary" type="reset"><RotateCcw size={16} />Reset filters</button>
      </form>
      {products.error && <p className="error" role="alert">{products.error}</p>}
      <State {...result}>
        <Table rows={result.data?.items} columns={columns} empty="No stock movements match these filters." />
        <Pager data={result.data} page={page} setPage={setPage} />
      </State>
    </section>
  </>
}
