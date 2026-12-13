import { useRef, useState } from 'react'
import { message } from '../utils/errors'

export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  async function run(action) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try { await action() }
    catch (failure) { setError(message(failure)) }
    finally { lock.current = false; setBusy(false) }
  }
  return { busy, error, run }
}
