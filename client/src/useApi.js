import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

/** Loads data from the API. `reload` fetches again. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const load = useCallback(() => {
    let alive = true
    // Reset to the loading state when the path changes or on reload.
    // oxlint-disable-next-line react/set-state-in-effect
    setState((s) => ({ ...s, loading: true, error: null }))
    api(path)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => { alive = false }
  }, [path])
  useEffect(load, [load])
  return { ...state, reload: load }
}
