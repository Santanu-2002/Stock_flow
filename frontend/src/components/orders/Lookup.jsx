import { useState } from 'react'
import { Field, Pager } from '../common/ui'
import { useData } from '../../hooks/useData'

export function Lookup({ endpoint, label, selected, onSelect, excluded = [] }) {
  const [q, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const data = useData(endpoint, { q, active: true, size: 20, page })
  const items = data.data?.items.filter((item) => !excluded.includes(item.id)) || []
  return <div className="lookup"><Field label={`Search ${label.toLowerCase()}`} value={q} onChange={(event) => { setQuery(event.target.value); setPage(1) }} />
    <Field label={label}><select required value={selected?.id || ''} onChange={(event) => onSelect(items.find((item) => item.id === Number(event.target.value)))}>
      <option value="">Choose {label.toLowerCase()}</option>{selected && !items.some((item) => item.id === selected.id) && <option value={selected.id}>{selected.name}</option>}
      {items.map((item) => <option key={item.id} value={item.id}>{item.name}{item.sku ? ` · ${item.sku}` : ''}</option>)}
    </select></Field>
    {data.data?.total === 0 && <small role="status">{q ? 'No matches. Try a shorter search.' : 'No active records available.'}</small>}
    {data.error && <p className="error" role="alert">{data.error}</p>}
    {data.data?.total > 20 && <Pager data={data.data} page={page} setPage={setPage} />}
  </div>
}
