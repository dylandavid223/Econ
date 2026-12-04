import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncData<T> {
  data: T | null
  error: Error | null
  loading: boolean
  reload: () => void
}

interface AsyncState<T> {
  data: T | null
  error: Error | null
  loading: boolean
}

/**
 * Run an async loader and expose its state.
 *
 * @param loader the function to run
 * @param deps   re-run when these change
 */
export function useAsyncData<T>(
  loader: () => Promise<T>,
  deps: readonly unknown[] = []
): AsyncData<T> {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    error: null,
    loading: true,
  })
  const [attempt, setAttempt] = useState(0)
  const loaderRef = useRef(loader)

  // Keep the latest loader without reading a ref during render.
  useEffect(() => {
    loaderRef.current = loader
  }, [loader])

  useEffect(() => {
    let cancelled = false

    Promise.resolve()
      .then(() => loaderRef.current())
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setState({
          data: null,
          error: error instanceof Error ? error : new Error(String(error)),
          loading: false,
        })
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt])

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, loading: true, error: null }))
    setAttempt((value) => value + 1)
  }, [])

  return { ...state, reload }
}
