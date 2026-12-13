import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { api } from '../api/client'
import { Badge, Field, Heading, State, Table } from '../components/common/ui'
import { useData } from '../hooks/useData'
import { useSubmit } from '../hooks/useSubmit'
import { useToast } from '../hooks/useToast'

export function SettingsPage() {
  const result = useData('/settings')
  const [revision, setRevision] = useState(0)
  const outbox = useData('/settings/outbox', {}, revision)
  const { busy, error, run } = useSubmit()
  const delivery = useSubmit()
  const toast = useToast()
  return <><Heading title="Settings" description="Configure approval rules and review notification delivery." /><section className="panel settings"><h2><SlidersHorizontal size={18} /> Order approval policy</h2><State {...result}><form className="form-stack" onSubmit={(event) => { event.preventDefault(); const amount = new FormData(event.currentTarget).get('amount'); run(async () => { await api.put('/settings', { amount }); toast('Approval threshold saved') }) }}>
    <p>Orders above this amount require manager approval.</p><Field label="Approval threshold (INR)" name="amount" type="number" min="0" step=".01" defaultValue={result.data?.amount} required />
    {error && <p className="error" role="alert">{error}</p>}<button className="button" disabled={busy}>Save settings</button></form></State></section>
    <section className="panel"><div className="section-heading"><div><h2>Email outbox</h2><p>Delivery mode: {result.data?.email_mode || '—'}</p></div><button className="button secondary" disabled={delivery.busy || !result.data || result.data.email_mode === 'disabled'} onClick={() => delivery.run(async () => { await api.post('/settings/outbox/retry'); setRevision(revision + 1); toast('Outbox retry finished') })}>Retry delivery</button></div>
    {delivery.error && <p className="error" role="alert">{delivery.error}</p>}<State {...outbox}><Table rows={outbox.data?.items} columns={[[ 'Subject', 'subject'], ['Recipient', 'recipient'], ['Status', (row) => <Badge value={row.status} />], ['Attempts', 'attempts']]} /></State></section>
  </>
}
