import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { api } from '../api/client'
import { useData } from './useData'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('search cancels obsolete requests and ignores responses arriving out of order', async () => {
  vi.useFakeTimers()
  let finish
  const get = vi.spyOn(api, 'get')
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    .mockResolvedValue({ data: 'current' })
  const { result, rerender, unmount } = renderHook(({ q, page }) => useData('/orders', { q, page }), {
    initialProps: { q: '', page: 1 },
  })
  rerender({ q: 'd', page: 1 })
  expect(get.mock.calls[0][1].signal.aborted).toBe(true)
  rerender({ q: 'desk', page: 1 })
  await act(async () => vi.advanceTimersByTimeAsync(299))
  expect(get).toHaveBeenCalledTimes(1)
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(get.mock.calls[1][0]).toBe('/orders?q=desk&page=1')
  await act(async () => finish({ data: 'stale' }))
  expect(result.current.data).toBe('current')
  await act(async () => rerender({ q: 'desk', page: 2 }))
  expect(get.mock.calls[2][0]).toBe('/orders?q=desk&page=2')
  rerender({ q: 'pending', page: 1 })
  unmount()
  await vi.advanceTimersByTimeAsync(500)
  expect(get).toHaveBeenCalledTimes(3)
})
