import { api } from '../../api/client'
import { Dialog, Field } from '../common/ui'
import { useSubmit } from '../../hooks/useSubmit'

export function Review({ order, action, close, saved }) {
  const { busy, error, run } = useSubmit()
  return <Dialog title={action === 'approve' ? 'Approve order' : 'Reject order'} close={close} busy={busy}><form className="form-stack" onSubmit={(event) => { event.preventDefault(); const remarks = new FormData(event.currentTarget).get('remarks'); run(async () => { await api.post(`/approvals/${order.id}`, { action, remarks }); saved() }) }}>
    <Field label="Remarks"><textarea name="remarks" required maxLength={255} /></Field>{error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancel</button><button className={`button ${action === 'reject' ? 'danger' : ''}`} disabled={busy}>{busy ? 'Saving…' : action === 'approve' ? 'Approve order' : 'Reject order'}</button></div>
  </form></Dialog>
}
