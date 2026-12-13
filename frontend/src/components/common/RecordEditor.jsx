import { api } from '../../api/client'
import { useSubmit } from '../../hooks/useSubmit'
import { Dialog, Field } from './ui'

export const activeField = ['active', 'Active', 'checkbox']

const options = { role: [['sales executive', 'Sales executive'], ['manager', 'Manager'], ['admin', 'Admin']], kind: [['in', 'Stock in'], ['out', 'Stock out'], ['set', 'Set stock balance']] }

export function RecordEditor({ kind, definition, row, close, saved }) {
  const { busy, error, run } = useSubmit()
  const removing = row?.remove
  const adjusting = kind === 'inventory'
  const title = removing ? `Deactivate ${definition.singular}` : adjusting ? `Adjust stock for ${row.name}` : `${row ? 'Edit' : 'Add'} ${definition.singular}`
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form)
    if (adjusting) {
      payload.quantity = Number(payload.quantity)
      payload.minimum = payload.minimum === '' ? null : Number(payload.minimum)
    } else {
      payload.active = form.has('active')
      if (kind === 'users' && !payload.password) delete payload.password
    }
    run(async () => {
      if (removing) await api.delete(`/${kind}/${row.id}`)
      else if (adjusting) await api.post(`/inventory/${row.product_id}/adjust`, payload)
      else if (row) await api.put(`/${kind}/${row.id}`, payload)
      else await api.post(`/${kind}`, payload)
      saved(removing ? 'Record deactivated' : 'Changes saved')
    })
  }
  return <Dialog title={title} close={close} busy={busy}><form className="form-stack" onSubmit={submit}>
    {removing ? <p>Deactivate {row.name}? Its historical records will remain available.</p> : definition.fields.map(([name, label, type]) => {
      const value = row?.[name] ?? ''
      if (options[type]) return <Field key={name} label={label}><select name={name} defaultValue={value || options[type][0][0]}>{options[type].map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
      if (type === 'checkbox') return <label className="check" key={name}><input type="checkbox" name={name} defaultChecked={row?.active ?? true} />{label}</label>
      if (type === 'textarea') return <Field key={name} label={label}><textarea name={name} defaultValue={value} required={name === 'reason'} maxLength={name === 'reason' ? 255 : name === 'address' ? 2000 : 4000} /></Field>
      const numeric = type === 'money' || type === 'number'
      return <Field key={name} label={row && name === 'password' ? 'New password (optional)' : label} name={name} type={numeric ? 'number' : type || 'text'} defaultValue={adjusting ? name === 'quantity' ? 0 : '' : value} min={numeric ? 0 : undefined} step={type === 'money' ? '.01' : undefined} minLength={name === 'password' ? 12 : undefined} maxLength={{ name: 140, sku: 64, category: 100, company: 140, email: 254, phone: 32, password: 256 }[name]} required={!['company', 'minimum'].includes(name) && !(row && name === 'password')} />
    })}
    {error && <p className="error" role="alert">{error}</p>}<div className="actions"><button type="button" className="button secondary" onClick={close} disabled={busy}>Cancel</button><button className={`button ${removing ? 'danger' : ''}`} disabled={busy}>{busy ? 'Saving…' : removing ? 'Deactivate' : 'Save changes'}</button></div>
  </form></Dialog>
}
