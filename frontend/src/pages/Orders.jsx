import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { Heading, Pager, State, Table } from '../components/common/ui'
import { orderColumns } from '../components/orders/orderColumns'
import { useData } from '../hooks/useData'

export function Orders({ approvals = false }) {
  const role = useSelector((state) => state.auth.user.role)
  const [q, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const result = useData(approvals ? '/approvals' : '/orders', { q, status: status || (approvals ? 'pending' : ''), page })
  return <><Heading title={approvals ? 'Approvals' : 'Sales orders'} description={approvals ? 'Review orders that require manager approval.' : 'Track orders from creation through fulfillment.'}
    action={!approvals && role === 'sales executive' && <Link className="button" to="/orders/new"><Plus size={18} />Create order</Link>} />
    <section className="panel"><div className="filters">{!approvals && <label className="search"><Search size={18} /><input aria-label="Search orders" placeholder="Search order or customer…" value={q} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>}
      <select aria-label="Order status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">{approvals ? 'Pending' : 'All statuses'}</option>{(approvals ? ['approved', 'rejected'] : ['pending', 'completed', 'rejected']).map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
      <State {...result}><Table columns={orderColumns} rows={result.data?.items} /><Pager data={result.data} page={page} setPage={setPage} /></State></section>
  </>
}
