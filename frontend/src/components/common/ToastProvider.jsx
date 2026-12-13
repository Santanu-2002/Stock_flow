import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { ToastContext } from './ToastContext'

export function ToastProvider({ children }) {
  const [toast, setToast] = useState('')
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 4500)
      return () => clearTimeout(timer)
    }
  }, [toast])
  return <ToastContext.Provider value={setToast}>{children}{toast && <div className="toast" role="status">{toast}<button className="icon" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={18} /></button></div>}</ToastContext.Provider>
}
