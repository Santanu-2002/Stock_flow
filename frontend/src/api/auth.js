import { api, clear } from './client'
import { store } from '../store'
import { auth, saved } from '../store/slices/authSlice'

export async function login(values) {
  const { data } = await api.post('/auth/login', values)
  localStorage.setItem('stockflow-token', data.access_token)
  store.dispatch(auth.actions.authenticated(data))
}
export async function restore() {
  if (!saved) return
  try {
    const { data } = await api.get('/auth/me')
    store.dispatch(auth.actions.restored(data))
  } catch {
    clear()
  }
}
