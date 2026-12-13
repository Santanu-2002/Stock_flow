import axios from 'axios'
import { store } from '../store'
import { auth } from '../store/slices/authSlice'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api' })
export function clear() {
  localStorage.removeItem('stockflow-token')
  store.dispatch(auth.actions.cleared())
}
api.interceptors.request.use((request) => {
  const token = store.getState().auth.token
  if (token) request.headers.Authorization = `Bearer ${token}`
  return request
})
api.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && error.config?.url !== '/auth/login') clear()
  return Promise.reject(error)
})
