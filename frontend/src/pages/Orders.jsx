import { ExportButton } from '../components/common/ExportButton'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { Heading, Pager, State, Table } from '../components/common/ui'
import { orderColumns } from '../components/orders/orderColumns'
import { useData } from '../hooks/useData'

const orderFields = { Order: 'number', Customer: 'customer', 'Date (UTC)': 'created_at', 'Total (INR)': 'total', Status: 'status' }

export function Orders({ approvals = false }) {
  const role = useSelector((state) => state.auth.user.role)
  const [q, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const filters = { q, status: status || (approvals ? 'pending' : '') }
  const result = useData(approvals ? '/approvals' : '/orders', { ...filters, page })
  return <><Heading title={approvals ? 'Approvals' : 'Sales orders'} description={approvals ? 'Review orders that require manager approval.' : 'Track orders from creation through fulfillment.'}
    action={!approvals && role === 'sales executive' && <Link className="button" to="/orders/new"><Plus size={18} />Create order</Link>} />
    <section className="panel"><div className="filters">{!approvals && <label className="search"><Search size={18} /><input type="search" aria-label="Search orders" placeholder="Search order or customer…" value={q} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>}
      <select aria-label="Order status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">{approvals ? 'Pending' : 'All statuses'}</option>{(approvals ? ['approved', 'rejected'] : ['pending', 'completed', 'rejected']).map((value) => <option key={value} value={value}>{value}</option>)}</select>
      {!approvals && <ExportButton path="/orders" filters={filters} columns={orderFields} name="sales-orders" disabled={!result.data?.total} />}
      </div>
      <State {...result}><Table label={approvals ? 'Approvals' : 'Sales orders'} empty={q || status ? 'No matching orders. Clear the search or change the status.' : approvals ? 'No orders are waiting for approval.' : 'No sales orders yet.'} columns={orderColumns} rows={result.data?.items} /><Pager data={result.data} page={page} setPage={setPage} /></State></section>
  </>
}
