import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { useToast } from '../../hooks/useToast'
import { downloadCsv, reportCsv } from '../../utils/csv'

export function ExportButton({ path, filters, columns, name, disabled }) {
  const [busy, setBusy] = useState(false)
  const request = useRef(null)
  const toast = useToast()
  useEffect(() => () => request.current?.abort(), [])

  async function exportRows() {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const file = await reportCsv(path, filters, columns, controller.signal)
      if (file) downloadCsv(file, name)
      else toast('No matching records to export.')
    } catch (error) {
      if (!controller.signal.aborted) toast(error.response?.data?.error?.message || 'Could not export the full report. Refresh and try again.')
    } finally {
      request.current = null
      setBusy(false)
    }
  }

  return <button type="button" className="button" disabled={disabled || busy} onClick={exportRows}>
    <Download size={17} />{busy ? 'Exporting...' : 'Export CSV'}
  </button>
}
