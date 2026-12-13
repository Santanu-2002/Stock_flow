import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { message } from '../utils/errors'

export function useData(path, params = {}, revision = 0) {
  const [result, setResult] = useState({ loading: true })
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null)).toString()
  const search = JSON.stringify([params.q, path === '/products' ? params.category : null])
  const lastSearch = useRef(search)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setResult({ loading: true })
    function load() {
      lastSearch.current = search
      api.get(path + (query ? '?' + query : ''), { signal })
        .then(({ data }) => { if (!signal.aborted) setResult({ data }) })
        .catch(error => { if (!signal.aborted) setResult({ error: message(error) }) })
    }

    let timer
    if (lastSearch.current === search) load()
    else timer = setTimeout(load, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [path, query, revision, search])
  return result
}
