import { useLayoutEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, Inbox, X } from 'lucide-react'

export function Badge({ value }) {
  return <span className={`badge ${String(value).replaceAll(' ', '-').toLowerCase()}`}>{value}</span>
}
export function State({ loading, error, children }) {
  if (loading) return <div className="skeleton" aria-label="Loading" role="status"><span /><span /><span /></div>
  if (error) return <p className="error" role="alert"><CircleAlert size={17} />{error}</p>
  return children
}
export function Empty({ text = 'No records match your filters.' }) {
  return <div className="empty" role="status"><Inbox aria-hidden="true" size={26} /><p>{text}</p></div>
}
export function Heading({ title, description, action }) {
  return <header className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</header>
}
export function Table({ columns, rows, empty, label = columns.map(([name]) => name).slice(0, 2).join(' and ') + ' table' }) {
  if (!rows?.length) return <Empty text={empty} />
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}><table aria-label={label}><thead><tr>{columns.map(([label]) => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>
    {rows.map((row, index) => <tr key={row.id ?? index}>{columns.map(([label, field]) => <td key={label}>{typeof field === 'function' ? field(row) : row[field]}</td>)}</tr>)}
  </tbody></table></div>
}
export function Pager({ data, page, setPage }) {
  if (!data) return null
  const last = Math.max(1, Math.ceil(data.total / data.size))
  return <div className="pager"><span role="status">{data.total} records · Page {page} of {last}</span><div><button type="button" className="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></button><button type="button" className="icon" aria-label="Next page" disabled={page >= last} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button></div></div>
}
export function Dialog({ title, close, busy, children }) {
  const dialog = useRef(null)
  useLayoutEffect(() => {
    const element = dialog.current
    const trigger = document.activeElement
    element.showModal()
    element.querySelector('input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')?.focus()
    return () => {
      element.close()
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); if (!busy) close() }} aria-labelledby="dialog-title"><div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button type="button" className="icon" aria-label="Close dialog" disabled={busy} onClick={close}><X size={19} /></button></div>{children}</dialog>
}
export function Field({ label, children, ...props }) {
  return <label className="field"><span>{label}</span>{children || <input {...props} />}</label>
}
