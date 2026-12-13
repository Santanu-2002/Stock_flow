import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { App } from '../App'
import { Guard } from './Guard'
import { api } from '../api/client'
import { store } from '../store'
import { CreateOrder } from '../pages/CreateOrder'
import { ToastProvider } from '../components/common/ToastProvider'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function renderAt(path, content) {
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><ToastProvider>{content}</ToastProvider></MemoryRouter></Provider>)
}

test('protected route redirects an anonymous user to sign-in', () => {
  renderAt('/orders', <App />)
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
})

test('guard displays access denied for the wrong role', () => {
  store.dispatch({ type: 'auth/authenticated', payload: { user: { role: 'sales executive' } } })
  try {
    renderAt('/users', <Routes><Route path="/users" element={<Guard roles={['admin']}><p>Private users</p></Guard>} /></Routes>)
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeTruthy()
    expect(screen.queryByText('Private users')).toBeNull()
  } finally {
    store.dispatch({ type: 'auth/cleared' })
  }
})

test('sign-in displays the API error and permits another attempt', async () => {
  const post = vi.spyOn(api, 'post').mockRejectedValue({ response: { data: { error: { message: 'Email or password is incorrect' } } } })
  renderAt('/login', <App />)
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'user@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Email or password is incorrect')
  expect(post).toHaveBeenCalledWith('/auth/login', { email: 'user@example.com', password: 'test-password' })
  expect(screen.getByRole('button', { name: 'Sign in' }).disabled).toBe(false)
})

test('order form sends selected products and quantities with a submission key', async () => {
  vi.spyOn(api, 'get').mockImplementation((path) => Promise.resolve({ data: { items: path.startsWith('/customers') ?
    [{ id: 4, name: 'Customer A' }] : [{ id: 7, name: 'Keyboard', price: '100.00', quantity: 5 }] } }))
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { id: 11, status: 'completed' } })
  renderAt('/orders/new', <Routes><Route path="/orders/new" element={<CreateOrder />} /><Route path="/orders/11" element={<p>Order saved</p>} /></Routes>)
  await screen.findByRole('option', { name: 'Customer A' })
  await screen.findByRole('option', { name: 'Keyboard' })
  fireEvent.change(screen.getByLabelText('Customer', { exact: true }), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('Product', { exact: true }), { target: { value: '7' } })
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Submit order' }))
  await waitFor(() => expect(post).toHaveBeenCalledWith('/orders', { customer_id: 4, items: [{ product_id: 7, quantity: 2 }] }, { headers: { 'Idempotency-Key': expect.any(String) } }))
  expect(await screen.findByText('Order saved')).toBeTruthy()
})

test('stock history preserves filters across pages and resets to the first page', async () => {
  const product = { id: 7, name: 'Desk', category: 'Office', sku: 'D7' }
  const get = vi.spyOn(api, 'get').mockImplementation(async path => ({
    data: path.endsWith('/products') ? [product] : {
      total: 16, size: 15, items: [{ ...product, created_at: '2025-02-02T23:59:59', movement_type: 'out', change: -2, balance: 8, reason: 'Adjustment' }],
    },
  }))
  store.dispatch({ type: 'auth/authenticated', payload: { user: { name: 'Admin', role: 'admin' } } })
  try {
    renderAt('/history', <App />)
    await screen.findByRole('option', { name: 'Desk (D7)' })
    for (const [label, value] of [['From (UTC)', '2025-02-01'], ['To (UTC)', '2025-02-02'], ['Product', '7'], ['Category', 'Office'], ['Movement type', 'out']]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    }
    fireEvent.click(screen.getByText('Apply filters'))
    const query = '/inventory/history?start=2025-02-01&end=2025-02-02&product_id=7&category=Office&movement_type=out&page='
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(query + '1', expect.anything()))
    fireEvent.click(await screen.findByLabelText('Next page'))
    await waitFor(() => expect(get).toHaveBeenLastCalledWith(query + '2', expect.anything()))
    fireEvent.click(screen.getByText('Reset filters'))
    await waitFor(() => expect(get).toHaveBeenLastCalledWith('/inventory/history?page=1', expect.anything()))
    expect(screen.getByLabelText('Product').value).toBe('')
  } finally {
    store.dispatch({ type: 'auth/cleared' })
  }
})
