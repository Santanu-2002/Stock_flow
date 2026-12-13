import { afterEach, expect, test, vi } from 'vitest'
import { api } from '../api/client'
import { csvLine, reportCsv } from './csv'

afterEach(() => vi.restoreAllMocks())

test('quotes CSV cells and neutralizes spreadsheet formulas', () => {
  expect(csvLine(['A,"B"\nC', null, 0])).toBe('"A,""B""\nC","","0"\r\n')
  for (const prefix of ['=', '+', '-', '@', '\t', '\r', '\n', '  =', '\uFEFF@', '\uFF1D']) {
    expect(csvLine([prefix + '1'])).toBe(`"'${prefix}1"\r\n`)
  }
})

test('requests all filtered pages and only serializes selected fields', async () => {
  const get = vi.spyOn(api, 'get')
  for (const id of [1, 2]) get.mockResolvedValueOnce({ data: { total: 2, items: [{ id, name: 'Item ' + id, private: 'hidden' }] } })
  const signal = new AbortController().signal
  const blob = await reportCsv('/inventory', { low: 'true', q: 'Item' }, { Product: 'name' }, signal)
  for (const page of [1, 2]) expect(get).toHaveBeenNthCalledWith(page, '/inventory', { params: { low: 'true', q: 'Item', page, size: 100 }, signal })
  const reader = new FileReader()
  const text = new Promise(resolve => { reader.onload = () => resolve(reader.result) })
  reader.readAsText(blob)
  expect(await text).toBe('"Product"\r\n"Item 1"\r\n"Item 2"\r\n')
})

test('does not return a partial export if access is denied on a later page', async () => {
  vi.spyOn(api, 'get').mockResolvedValueOnce({ data: { total: 2, items: [{ id: 1 }] } }).mockRejectedValueOnce(new Error('Forbidden'))
  await expect(reportCsv('/orders', { status: 'pending' }, { Order: 'number' }, new AbortController().signal)).rejects.toThrow('Forbidden')
})
