import { describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'

import { useAsyncData } from './useAsyncData'

describe('useAsyncData', () => {
  it('moves from loading to loaded', async () => {
    const { result } = renderHook(() => useAsyncData(async () => ['a', 'b'], []))

    expect(result.current.loading).toBe(true)

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.data).toEqual(['a', 'b'])
    expect(result.current.error).toBeNull()
  })

  it('moves from loading to failed and keeps the error', async () => {
    const failure = new Error('boom')
    const { result } = renderHook(() => useAsyncData(async () => Promise.reject(failure), []))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe(failure)
    expect(result.current.data).toBeNull()
  })

  it('re-runs the loader when reload is called', async () => {
    const loader = vi.fn(async () => 'value')
    const { result } = renderHook(() => useAsyncData(loader, []))

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(loader).toHaveBeenCalledTimes(1)

    await act(async () => {
      result.current.reload()
    })

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2))
  })
})
