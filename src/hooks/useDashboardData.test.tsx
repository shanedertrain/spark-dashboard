import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fetchSnapshot, type Snapshot } from '../api'
import { useDashboardData } from './useDashboardData'

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()
  return { ...actual, fetchSnapshot: vi.fn() }
})

const mockedFetchSnapshot = vi.mocked(fetchSnapshot)

function snapshot(host: string): Snapshot {
  return {
    status: { host, models: [], gateway: { up: true }, appliance: { up: true } },
    goals: { goals: [] }, activity: null, metrics: null, profile: null, digest: null,
    canary: null, queue: null, backlog: null, fleet: null, agentRuns: null, telemetry: null,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers()
  mockedFetchSnapshot.mockReset()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('does not start another poll while a snapshot is pending', async () => {
  const pending = deferred<Snapshot>()
  mockedFetchSnapshot.mockReturnValue(pending.promise)
  renderHook(() => useDashboardData(1000))

  expect(mockedFetchSnapshot).toHaveBeenCalledTimes(1)
  await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
  expect(mockedFetchSnapshot).toHaveBeenCalledTimes(1)
})

test('aborts the active snapshot on unmount', () => {
  const pending = deferred<Snapshot>()
  mockedFetchSnapshot.mockReturnValue(pending.promise)
  const { unmount } = renderHook(() => useDashboardData(1000))

  const signal = mockedFetchSnapshot.mock.calls[0][0] as AbortSignal
  expect(signal).toBeInstanceOf(AbortSignal)
  expect(signal.aborted).toBe(false)
  unmount()
  expect(signal.aborted).toBe(true)
})

test('recovers from a hard poll failure without discarding the last good snapshot', async () => {
  mockedFetchSnapshot
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(snapshot('recovered'))
    .mockRejectedValueOnce(new Error('offline again'))
  const { result } = renderHook(() => useDashboardData(1000))

  await act(async () => { await Promise.resolve() })
  expect(result.current).toMatchObject({ loaded: false, stale: true })

  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  expect(result.current.data.status?.host).toBe('recovered')
  expect(result.current).toMatchObject({ loaded: true, stale: false })

  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  expect(result.current.data.status?.host).toBe('recovered')
  expect(result.current).toMatchObject({ loaded: true, stale: true })
})

test('ignores a request that resolves after the polling effect is replaced', async () => {
  const oldPoll = deferred<Snapshot>()
  mockedFetchSnapshot
    .mockReturnValueOnce(oldPoll.promise)
    .mockResolvedValueOnce(snapshot('new'))
  const { result, rerender } = renderHook(
    ({ interval }) => useDashboardData(interval),
    { initialProps: { interval: 1000 } },
  )

  const oldSignal = mockedFetchSnapshot.mock.calls[0][0] as AbortSignal
  rerender({ interval: 500 })
  await act(async () => { await Promise.resolve() })
  expect(oldSignal).toBeInstanceOf(AbortSignal)
  expect(oldSignal.aborted).toBe(true)
  expect(result.current.data.status?.host).toBe('new')

  await act(async () => { oldPoll.resolve(snapshot('old')); await Promise.resolve() })
  expect(result.current.data.status?.host).toBe('new')
})
