import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../api/client'
import { Field, Heading } from '../components/common/ui'
import { Lookup } from '../components/orders/Lookup'
import { useSubmit } from '../hooks/useSubmit'
import { useToast } from '../hooks/useToast'
import { money } from '../utils/format'

export function CreateOrder() {
  const [customer, setCustomer] = useState(null)
  const [lines, setLines] = useState([{ key: 1, quantity: 1 }])
  const next = useRef(2)
  const attempt = useRef({})
  const navigate = useNavigate()
  const toast = useToast()
  const { busy, error, run } = useSubmit()
  const total = lines.reduce((sum, line) => sum + Number(line.product?.price || 0) * Number(line.quantity), 0)
  const invalidLine = lines.some(({ product, quantity }) => {
    const units = Number(quantity)
    return !product || !Number.isInteger(units) || units < 1 || units > Math.min(product.quantity, 1000000)
  })
  const update = (key, values) => setLines((previous) => previous.map((line) => line.key === key ? { ...line, ...values } : line))
  function submit(event) {
    event.preventDefault()
    if (!customer || lines.some((line) => !line.product)) return
    const payload = { customer_id: customer.id, items: lines.map((line) => ({ product_id: line.product.id, quantity: Number(line.quantity) })) }
    const signature = JSON.stringify(payload)
    if (attempt.current.signature !== signature) attempt.current = { signature, key: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('') }
    run(async () => {
      const { data } = await api.post('/orders', payload, { headers: { 'Idempotency-Key': attempt.current.key } })
      toast(data.status === 'pending' ? 'Order sent for approval' : 'Order completed')
      navigate(`/orders/${data.id}`)
    })
  }
  return <><Heading title="Create order" description="Choose a customer and add the products for this sale." action={<Link className="button secondary" to="/orders">Sales orders</Link>} /><form className="order-form" onSubmit={submit}>
    <section className="panel"><h2>Customer</h2><Lookup endpoint="/customers" label="Customer" selected={customer} onSelect={setCustomer} /></section>
    <section className="panel"><div className="section-heading"><h2>Order items</h2><button className="button secondary" type="button" disabled={busy || lines.length >= 100} onClick={() => setLines([...lines, { key: next.current++, quantity: 1 }])}><Plus size={17} />Add item</button></div>
      {lines.map((line, index) => <div role="group" aria-label={`Order item ${index + 1}`} className="order-line" key={line.key}><Lookup endpoint="/products" label="Product" selected={line.product} onSelect={(product) => update(line.key, { product })} excluded={lines.filter((other) => other.key !== line.key).map((other) => other.product?.id)} />
        <Field label="Quantity" type="number" min="1" max={Math.max(0, Math.min(line.product?.quantity ?? 1000000, 1000000))} required value={line.quantity} onChange={(event) => update(line.key, { quantity: event.target.value })} />
        <div className="line-price"><small>{line.product ? `${line.product.quantity} available · ${money(line.product.price)} each` : 'Select a product'}</small><strong>{money(Number(line.product?.price || 0) * Number(line.quantity))}</strong></div>
        <button className="icon" type="button" aria-label={`Remove item ${index + 1}`} disabled={lines.length === 1 || busy} onClick={() => setLines(lines.filter((item) => item.key !== line.key))}><Trash2 size={18} /></button></div>)}
    </section><div className="panel order-total"><div><small>Grand total</small><strong>{money(total)}</strong></div><button className="button" disabled={busy || !customer || invalidLine}>{busy ? 'Submitting…' : 'Submit order'}</button>{error && <p className="error" role="alert">{error}</p>}</div>
  </form></>
}
