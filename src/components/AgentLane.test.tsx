import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AgentLane } from './AgentLane'
import { installFetch } from '../__tests__/testutils'

beforeEach(() => { installFetch() })          // serves /api/agent-lanes -> AGENT_LANES fixture
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const laneResponse = (diff = 'fresh diff') => new Response(JSON.stringify({
  found: true, id: 'e1', build: { agent: 'MELCHIOR', role: 'BUILD', status: 'running', diff },
}), { status: 200, headers: { 'Content-Type': 'application/json' } })

test('BUILD lane transitions from loading to status above the fetched diff', async () => {
  const { container } = render(<AgentLane id="e1" lane="build" />)
  expect(container.textContent || '').toMatch(/loading/i)
  await waitFor(() => expect(container.textContent).toMatch(/load_run/))
  expect(container.textContent).toMatch(/BUILD|MELCHIOR/)
  const status = [...container.querySelectorAll('.log-meta')].find(e => /Status:/.test(e.textContent || '')) as HTMLElement
  const diff = container.querySelector('.log-tests') as HTMLElement
  expect(status).toBeTruthy()
  // status must precede the diff in document order
  expect(status.compareDocumentPosition(diff) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('GATE lane shows the verdict, rounds, and counterexample', async () => {
  const { container } = render(<AgentLane id="e1" lane="gate" />)
  await waitFor(() => expect(container.textContent).toMatch(/adequate/))
  expect(container.textContent).toMatch(/load_run\(5, 5\)/)                // the counterexample
})

test('QA lane shows the independent adversarial test and outcome', async () => {
  const { container } = render(<AgentLane id="e1" lane="qa" />)
  await waitFor(() => expect(container.textContent).toMatch(/test_adversarial/))
  expect(container.textContent).toMatch(/agree/)                          // outcome
})

test('schedules the next poll only after the current request settles', async () => {
  vi.useFakeTimers()
  let resolveFirst!: (response: Response) => void
  const fetchMock = vi.fn()
    .mockImplementationOnce(() => new Promise<Response>((resolve) => { resolveFirst = resolve }))
    .mockImplementation(() => new Promise<Response>(() => {}))
  vi.stubGlobal('fetch', fetchMock)

  const { unmount } = render(<AgentLane id="e1" lane="build" />)
  expect(fetchMock).toHaveBeenCalledTimes(1)

  await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
  expect(fetchMock).toHaveBeenCalledTimes(1)

  await act(async () => {
    resolveFirst(laneResponse())
    await Promise.resolve()
  })
  await act(async () => { await vi.advanceTimersByTimeAsync(1999) })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await act(async () => { await vi.advanceTimersByTimeAsync(1) })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  unmount()
})

test('recovers after an initial error and preserves the last good response on a later failure', async () => {
  vi.useFakeTimers()
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(laneResponse('recovered diff'))
    .mockRejectedValueOnce(new Error('offline again'))
  vi.stubGlobal('fetch', fetchMock)

  const { container } = render(<AgentLane id="e1" lane="build" />)
  await act(async () => { await Promise.resolve() })
  expect(container.textContent).toMatch(/failed to load/i)

  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  expect(container.textContent).toMatch(/recovered diff/)
  expect(container.textContent).not.toMatch(/failed to load/i)

  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  expect(container.textContent).toMatch(/recovered diff/)
  expect(container.textContent).not.toMatch(/failed to load/i)
})

test('aborts the in-flight request and stops polling when unmounted', async () => {
  vi.useFakeTimers()
  let requestSignal: AbortSignal | undefined
  const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    requestSignal = init?.signal ?? undefined
    return new Promise<Response>((_resolve, reject) => {
      requestSignal?.addEventListener(
        'abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true },
      )
    })
  })
  vi.stubGlobal('fetch', fetchMock)

  const { unmount } = render(<AgentLane id="e1" lane="build" />)
  expect(requestSignal?.aborted).toBe(false)
  unmount()
  expect(requestSignal?.aborted).toBe(true)

  await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
