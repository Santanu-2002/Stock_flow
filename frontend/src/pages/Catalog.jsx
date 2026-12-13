import { ExportButton } from '../components/common/ExportButton'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { Plus, Search, Upload } from 'lucide-react'
import { RecordEditor } from '../components/common/RecordEditor'
import { Badge, Heading, Pager, State, Table } from '../components/common/ui'
import { customerDefinition } from '../components/customers/customerDefinition'
import { inventoryDefinition } from '../components/inventory/inventoryDefinition'
import { ProductImport } from '../components/products/ProductImport'
import { productDefinition } from '../components/products/productDefinition'
import { userDefinition } from '../components/common/userDefinition'
import { useData } from '../hooks/useData'
import { useToast } from '../hooks/useToast'

const inventoryFields = {
  Product: 'name', SKU: 'sku', 'In stock': 'quantity', 'Minimum stock': 'minimum',
  Status: row => row.quantity <= row.minimum ? 'Low stock' : 'In stock',
}

const definitions = {
  products: productDefinition,
  customers: customerDefinition,
  users: userDefinition,
  inventory: inventoryDefinition,
}

export function Catalog({ kind }) {
  const definition = definitions[kind]
  const role = useSelector((state) => state.auth.user.role)
  const canEdit = role === 'admin' || (role === 'sales executive' && kind === 'customers')
  const [page, setPage] = useState(1)
  const [q, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [category, setCategory] = useState('')
  const [importing, setImporting] = useState(false)
  const [editor, setEditor] = useState(null)
  const [revision, setRevision] = useState(0)
  const toast = useToast()
  const inventory = kind === 'inventory'
  const filters = inventory ? { q, ...(filter && { low: filter }) } : { q, active: filter, category: kind === 'products' ? category : '' }
  const result = useData('/' + kind, { ...filters, page }, revision)
  const columns = [...definition.columns]
  if (!inventory) columns.push(['Status', (row) => <Badge value={row.active ? 'Active' : 'Inactive'} />])
  if (canEdit) columns.push(['Actions', (row) => <div className="row-actions"><button className="text-button" aria-label={(inventory ? 'Adjust ' : 'Edit ') + row.name} onClick={() => setEditor({ row })}>{inventory ? 'Adjust' : 'Edit'}</button>{['products', 'customers'].includes(kind) && row.active && <button className="text-button red" aria-label={'Deactivate ' + row.name} onClick={() => setEditor({ row: { ...row, remove: true } })}>Deactivate</button>}</div>])
  return <><Heading title={definition.title} description={definition.description} action={inventory ? <Link className="button secondary" to="/history">Stock history</Link> : canEdit && <button className="button" onClick={() => setEditor({})}><Plus size={18} />Add {definition.singular}</button>} />
    <section className="panel"><div className="filters"><label className="search"><Search size={18} /><input type="search" aria-label={`Search ${kind}`} placeholder={`Search ${kind}…`} value={q} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      <select aria-label="Filter status" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1) }}><option value="">All statuses</option><option value="true">{inventory ? 'Low stock' : 'Active'}</option>{!inventory && <option value="false">Inactive</option>}</select>
      {kind === 'products' && role === 'admin' && <button className="button secondary" onClick={() => setImporting(true)}><Upload size={17} />Import CSV</button>}
      {inventory && role === 'admin' && <ExportButton path="/inventory" filters={filters} columns={inventoryFields} name="inventory" disabled={!result.data?.total} />}
      {kind === 'products' && <input aria-label="Filter by category" placeholder="Category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }} />}
    </div><State {...result}><Table label={definition.title} empty={q || filter || category ? 'No matches. Clear the search or change your filters.' : 'No ' + kind + ' records yet.'} columns={columns} rows={result.data?.items} /><Pager data={result.data} page={page} setPage={setPage} /></State></section>
    {importing && kind === 'products' && role === 'admin' && <ProductImport close={() => setImporting(false)} saved={text => {
      setImporting(false)
      setPage(1)
      setRevision(value => value + 1)
      toast(text)
    }} />}
    {editor && <RecordEditor kind={kind} definition={definition} row={editor.row} close={() => setEditor(null)} saved={(text) => { setEditor(null); setRevision(revision + 1); toast(text) }} />}
  </>
}
