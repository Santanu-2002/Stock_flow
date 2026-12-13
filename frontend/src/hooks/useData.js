import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { message } from '../utils/errors'

export function useData(path, params = {}, revision = 0) {
  const [result, setResult] = useState({ loading: true })
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null)).toString()
  useEffect(() => {
    const controller = new AbortController()
    setResult({ loading: true })
    api.get(path + (query ? '?' + query : ''), { signal: controller.signal })
      .then(({ data }) => setResult({ data }))
      .catch((error) => { if (!controller.signal.aborted) setResult({ error: message(error) }) })
    return () => controller.abort()
  }, [path, query, revision])
  return result
}
