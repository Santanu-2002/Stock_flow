import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { restore } from './api/auth'
import { store } from './store'
import { ToastProvider } from './components/common/ToastProvider'
import './styles/global.css'

createRoot(document.getElementById('root')).render(<Provider store={store}><BrowserRouter><ToastProvider><App /></ToastProvider></BrowserRouter></Provider>)
restore()
