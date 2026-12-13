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
