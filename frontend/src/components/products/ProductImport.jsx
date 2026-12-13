import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { api } from '../../api/client'
import { csvLine, downloadCsv } from '../../utils/csv'
import { message } from '../../utils/errors'
import { Dialog, Field, Pager } from '../common/ui'

function sample() {
  const lines = [
    ['sku', 'name', 'category', 'price', 'description', 'active'],
    ['SAMPLE-001', 'Desk lamp', 'Office', '899.00', 'LED lamp, adjustable', 'true'],
    ['SAMPLE-002', 'Notebook', 'Stationery', '120.50', 'A5 ruled notebook', 'true'],
  ]
  downloadCsv(new Blob(['\uFEFF', ...lines.map(csvLine)], { type: 'text/csv;charset=utf-8' }), 'stockflow-products-sample')
}

export function ProductImport({ close, saved }) {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [errorsOnly, setErrorsOnly] = useState(false)
  const rows = result?.rows.filter(row => !errorsOnly || row.errors.length) || []
  const size = 10

  function choose(event) {
    const next = event.target.files[0]
    setFile(null)
    setResult(null)
    setError('')
    if (!next) return
    if (!/\.csv$/i.test(next.name) || !next.size || next.size > 1048576) {
      setError('Choose a non-empty CSV file up to 1 MiB.')
      return
    }
    setFile(next)
  }

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/products/import', file, {
        params: { filename: file.name, preview: result?.preview },
        headers: { 'Content-Type': 'text/csv' },
      })
      if (data.imported) {
        saved(data.imported + (data.imported === 1 ? ' product imported.' : ' products imported.'))
        return
      }
      setResult(data)
      setPage(1)
      setErrorsOnly(false)
    } catch (failure) {
      setResult(null)
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="Import products" close={close} busy={busy}>
    <div className="form-stack product-import">
      <p>Upload a UTF-8 CSV with up to 500 products (1 MiB). Include SKU, name, category and price in INR. Description and active status are optional.</p>
      <button type="button" className="text-button sample-download" onClick={sample}><Download size={16} />Download sample CSV</button>
      <Field label="Product CSV" type="file" accept=".csv,text/csv" onChange={choose} disabled={busy} />
      <p>New products start with zero stock. Duplicate SKUs and invalid rows block the entire import.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {result && <>
        <div className="section-heading">
          <h2>Preview ({result.rows.length})</h2>
          {result.invalid > 0 && <label className="check"><input type="checkbox" checked={errorsOnly} onChange={event => { setErrorsOnly(event.target.checked); setPage(1) }} />Only rows with errors ({result.invalid})</label>}
        </div>
        {result.invalid > 0 && <p className="error" role="alert">Correct the highlighted rows and select the updated file. Nothing has been imported.</p>}
        <div className="table-scroll" role="region" aria-label="Product preview" tabIndex={0}>
          <table aria-label="Product preview">
            <thead><tr>{['Line', 'Validation', 'SKU', 'Name', 'Category', 'Price (INR)', 'Active', 'Description'].map(label => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.slice((page - 1) * size, page * size).map(({ line, fields, errors }) =>
              <tr key={line} className={errors.length ? 'invalid-row' : ''}>
                <td>{line}</td><td>{errors.length ? errors.map(issue => <div key={issue}>{issue}</div>) : 'Ready'}</td>
                <td>{fields.sku}</td><td>{fields.name}</td><td>{fields.category}</td><td>{fields.price}</td><td>{String(fields.active)}</td><td>{fields.description}</td>
              </tr>)}</tbody>
          </table>
        </div>
        {rows.length > size && <Pager data={{ total: rows.length, size }} page={page} setPage={setPage} />}
      </>}
      <div className="actions">
        <button type="button" className="button cancel" disabled={busy} onClick={close}>Cancel</button>
        <button type="button" className="button" onClick={submit} disabled={!file || busy || !!result?.invalid}>
          <Upload size={16} />{result?.preview ? (busy ? 'Importing...' : 'Import ' + result.rows.length + (result.rows.length === 1 ? ' product' : ' products')) : (busy ? 'Checking...' : 'Preview CSV')}
        </button>
      </div>
    </div>
  </Dialog>
}
