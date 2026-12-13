import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useParams } from 'react-router-dom'
import { Review } from '../components/approvals/Review'
import { Badge, Heading, State, Table } from '../components/common/ui'
import { useData } from '../hooks/useData'
import { useToast } from '../hooks/useToast'
import { date, money } from '../utils/format'

export function OrderDetails() {
  const { id } = useParams()
  const user = useSelector((state) => state.auth.user)
  const [revision, setRevision] = useState(0)
  const [action, setAction] = useState('')
  const result = useData(`/orders/${id}`, {}, revision)
  const order = result.data
  const toast = useToast()
  return <State {...result}>{order && <><Heading title={order.number} description={`${order.customer} · ${date(order.created_at)}`} action={<Badge value={order.status} />} />
    <section className="panel"><h2>Order items</h2><Table rows={order.items} columns={[[ 'Product', 'name'], ['Category', 'category'], ['Quantity', 'quantity'], ['Unit price', (row) => money(row.unit_price)], ['Subtotal', (row) => money(row.subtotal)]]} /><div className="order-total"><div><small>Grand total</small><strong>{money(order.total)}</strong></div></div></section>
    {order.approval && <section className="panel"><div className="section-heading"><h2>Approval</h2><Badge value={order.approval.status} /></div>{order.approval.remarks && <p>{order.approval.remarks}</p>}
      {user.role === 'manager' && user.id !== order.creator_id && order.status === 'pending' && <div className="actions"><button className="button danger" onClick={() => setAction('reject')}>Reject</button><button className="button" onClick={() => setAction('approve')}>Approve</button></div>}</section>}
    {action && <Review order={order} action={action} close={() => setAction('')} saved={() => { toast(action === 'approve' ? 'Order approved' : 'Order rejected'); setAction(''); setRevision(revision + 1) }} />}
  </>}</State>
}
