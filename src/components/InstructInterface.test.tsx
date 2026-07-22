import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { InstructInterface } from './InstructInterface'

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('renders accessible capability controls and prefixes the submitted prompt', async () => {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/capabilities') {
      return Promise.resolve(jsonResponse({ capabilities: ['code', 'vl'], lifecycle: {} }))
    }
    if (url === '/api/instruct' && init?.method === 'POST') {
      return Promise.resolve(jsonResponse({ status: 'queued', job_id: 'j1', position: 1 }))
    }
    return Promise.resolve(jsonResponse({
      status: 'done', job_id: 'j1', result: { ok: true, final: 'done', plan: ['code', 'gate'] },
    }))
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  const { container } = render(<InstructInterface />)

  await waitFor(() => expect(container.querySelector('.instruct-chip')).not.toBeNull())
  const chip = container.querySelector('.instruct-chip') as HTMLButtonElement
  expect(chip.getAttribute('aria-pressed')).toBe('false')
  expect(container.querySelector('#instruct-prompt')?.getAttribute('aria-label')).toBe('Task prompt')
  expect(container.querySelector('#instruct-output')?.getAttribute('aria-live')).toBe('polite')
  await user.click(chip)
  expect(chip.getAttribute('aria-pressed')).toBe('true')
  await user.type(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, 'build X')
  await user.click(container.querySelector('.instruct-run') as HTMLButtonElement)

  await waitFor(() => expect(container.querySelector('#instruct-output')?.textContent).toMatch(/done/))
  expect(container.querySelector('#instruct-output')?.textContent).toMatch(/code → gate/)
  const submitCall = fetchMock.mock.calls.find(([url]) => url === '/api/instruct')
  expect(JSON.parse(String(submitCall?.[1]?.body))).toEqual({ prompt: '[code] build X' })
})

test('coalesces duplicate clicks for the complete submit and poll lifecycle', async () => {
  let resolveSubmit!: (response: Response) => void
  const fetchMock = vi.fn((url: string) => {
    if (url === '/api/capabilities') {
      return Promise.resolve(jsonResponse({ capabilities: [] }))
    }
    if (url === '/api/instruct') {
      return new Promise<Response>((resolve) => { resolveSubmit = resolve })
    }
    return Promise.resolve(jsonResponse({
      status: 'done', job_id: 'j1', result: { ok: true, final: 'done' },
    }))
  })
  vi.stubGlobal('fetch', fetchMock)
  const { container } = render(<InstructInterface />)
  fireEvent.change(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, {
    target: { value: 'build X' },
  })
  const button = container.querySelector('.instruct-run') as HTMLButtonElement

  act(() => {
    button.click()
    button.click()
  })

  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/instruct')).toHaveLength(1)
  await act(async () => {
    resolveSubmit(jsonResponse({ status: 'queued', job_id: 'j1', position: 1 }))
  })
  await waitFor(() => expect(container.querySelector('#instruct-output')?.textContent).toMatch(/done/))
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/instruct')).toHaveLength(1)
})

test('polls serially through nonterminal states and stops after completion', async () => {
  vi.useFakeTimers()
  const statuses = [
    { status: 'queued', job_id: 'j1', result: null },
    { status: 'running', job_id: 'j1', result: null },
    { status: 'done', job_id: 'j1', result: { ok: true, final: 'answer' } },
  ]
  let pollCalls = 0
  const fetchMock = vi.fn((url: string) => {
    if (url === '/api/capabilities') return Promise.resolve(jsonResponse({ capabilities: [] }))
    if (url === '/api/instruct') {
      return Promise.resolve(jsonResponse({ status: 'queued', job_id: 'j1', position: 1 }))
    }
    const response = statuses[pollCalls] ?? statuses[statuses.length - 1]
    pollCalls += 1
    return Promise.resolve(jsonResponse(response))
  })
  vi.stubGlobal('fetch', fetchMock)
  const { container } = render(<InstructInterface />)
  fireEvent.change(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, {
    target: { value: 'build X' },
  })

  await act(async () => { (container.querySelector('.instruct-run') as HTMLButtonElement).click() })
  expect(pollCalls).toBe(1)
  expect(container.querySelector('#instruct-output')?.textContent).toContain('queued')

  await act(async () => { await vi.advanceTimersByTimeAsync(1200) })
  expect(pollCalls).toBe(2)
  expect(container.querySelector('#instruct-output')?.textContent).toContain('running')
  await act(async () => { await vi.advanceTimersByTimeAsync(1200) })
  expect(pollCalls).toBe(3)
  expect(container.querySelector('#instruct-output')?.textContent).toContain('answer')
  expect((container.querySelector('.instruct-run') as HTMLButtonElement).disabled).toBe(false)

  await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
  expect(pollCalls).toBe(3)
})

test('aborts an in-flight poll when the panel unmounts', async () => {
  let pollSignal: AbortSignal | undefined
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/capabilities') return Promise.resolve(jsonResponse({ capabilities: [] }))
    if (url === '/api/instruct') {
      return Promise.resolve(jsonResponse({ status: 'queued', job_id: 'j1', position: 1 }))
    }
    pollSignal = init?.signal ?? undefined
    return new Promise<Response>((_resolve, reject) => {
      pollSignal?.addEventListener(
        'abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true },
      )
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  const { container, unmount } = render(<InstructInterface />)
  fireEvent.change(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, {
    target: { value: 'build X' },
  })
  act(() => { (container.querySelector('.instruct-run') as HTMLButtonElement).click() })
  await waitFor(() => expect(pollSignal).toBeDefined())
  expect(pollSignal?.aborted).toBe(false)

  unmount()

  expect(pollSignal?.aborted).toBe(true)
})

test('bounds a hung instruction lifecycle and surfaces a timeout', async () => {
  vi.useFakeTimers()
  let submitSignal: AbortSignal | undefined
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url === '/api/capabilities') return Promise.resolve(jsonResponse({ capabilities: [] }))
    submitSignal = init?.signal ?? undefined
    return new Promise<Response>((_resolve, reject) => {
      submitSignal?.addEventListener(
        'abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true },
      )
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  const { container } = render(<InstructInterface />)
  fireEvent.change(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, {
    target: { value: 'build X' },
  })
  act(() => { (container.querySelector('.instruct-run') as HTMLButtonElement).click() })

  await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60 * 1000) })

  expect(submitSignal?.aborted).toBe(true)
  expect(container.querySelector('#instruct-output')?.textContent).toMatch(/timed out/i)
  expect((container.querySelector('.instruct-run') as HTMLButtonElement).disabled).toBe(false)
})

test('surfaces a rejected submission without polling', async () => {
  const fetchMock = vi.fn((url: string) => {
    if (url === '/api/capabilities') return Promise.resolve(jsonResponse({ capabilities: [] }))
    return Promise.resolve(jsonResponse({ status: 'error', error: 'gateway down' }))
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  const { container } = render(<InstructInterface />)
  await user.type(container.querySelector('#instruct-prompt') as HTMLTextAreaElement, 'build X')
  await user.click(container.querySelector('.instruct-run') as HTMLButtonElement)

  await waitFor(() => expect(container.querySelector('#instruct-output')?.textContent).toMatch(/gateway down/))
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
