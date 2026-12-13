import { api } from '../api/client'

function cell(value) {
  const text = String(value ?? '')
  const unsafe = /^[\s\p{Cc}\p{Cf}]*[=+@\-\uFF1D\uFF0B\uFF20\uFF0D\t\r\n]/u.test(text)
  return `"${unsafe ? "'" : ''}${text.replaceAll('"', '""')}"`
}

export function csvLine(values) {
  return values.map(cell).join(',') + '\r\n'
}

export async function reportCsv(path, filters, columns, signal) {
  const parts = ['\uFEFF', csvLine(Object.keys(columns))]
  const fields = Object.values(columns)
  const ids = new Set()
  let total
  for (let page = 1; ; page++) {
    const { data } = await api.get(path, { params: { ...filters, page, size: 100 }, signal })
    signal.throwIfAborted()
    total ??= data.total
    if (!total) return null
    if (data.total !== total || !data.items.length) throw new Error('Report changed')
    for (const row of data.items) {
      if (ids.has(row.id)) throw new Error('Duplicate record')
      ids.add(row.id)
      parts.push(csvLine(fields.map(field => typeof field === 'function' ? field(row) : row[field])))
    }
    if (ids.size === total) return new Blob(parts, { type: 'text/csv;charset=utf-8' })
  }
}

export function downloadCsv(blob, name) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
