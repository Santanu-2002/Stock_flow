import { useContext } from 'react'
import { ToastContext } from '../components/common/ToastContext'

export const useToast = () => useContext(ToastContext)
