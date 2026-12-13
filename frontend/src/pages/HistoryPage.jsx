import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heading, Pager, State, Table } from '../components/common/ui'
import { useData } from '../hooks/useData'
import { date } from '../utils/format'

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const result = useData('/inventory/history', { page })
  return <><Heading title="Stock history" description="Review stock adjustments and deductions from completed sales." action={<Link className="button secondary" to="/inventory">Inventory</Link>} /><section className="panel"><State {...result}><Table rows={result.data?.items} columns={[[ 'Date', (row) => date(row.created_at)], ['Product', 'name'], ['Change', (row) => row.change > 0 ? '+' + row.change : row.change], ['Balance', 'balance'], ['Reason', 'reason']]} /><Pager data={result.data} page={page} setPage={setPage} /></State></section></>
}
