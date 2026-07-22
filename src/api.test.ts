import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  fetchAgentLanes, fetchCapabilities, fetchGoalDetail, fetchSnapshot, instruct, pollInstruct,
} from './api'
import {
  ACTIVITY, AGENT_LANES, AGENT_RUNS, BACKLOG, CANARY, DETAIL, DIGEST, FLEET,
  GOALS, METRICS, PROFILE, QUEUE, STATUS, TELEMETRY,
} from './__tests__/fixtures'

const VALID: Record<string, unknown> = {
  '/api/status': { host: 'node', models: [], gateway: { up: true }, appliance: { up: true } },
  '/api/goals': { goals: [] },
  '/api/activity': { activity: [] },
  '/api/metrics': { metrics: {} },
  '/api/profile': { profile: {} },
  '/api/digest': { entries: [] },
  '/api/canary': { events: [], deploys: [] },
  '/api/queue': { queued: [] },
  '/api/backlog': { items: [] },
  '/api/fleet': { fleet: [] },
  '/api/agent-runs': { runs: [] },
  '/api/telemetry': {
    gpu_temp_c: null, power_w: null, gpu_util_pct: null, tokens_per_sec: 0, tokens_ok: false, ok: false,
  },
}

let overrides: Record<string, unknown>
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  overrides = {}
  fetchMock = vi.fn((input: string | URL | Request, _init?: RequestInit) => {
    const url = String(input)
    const body = Object.prototype.hasOwnProperty.call(overrides, url) ? overrides[url] : VALID[url]
    return Promise.resolve(new Response(JSON.stringify(body), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }))
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => { vi.unstubAllGlobals() })

test.each([
  ['/api/activity', { activity: {} }, 'activity', { activity: [] }],
  ['/api/metrics', { metrics: [] }, 'metrics', { metrics: {} }],
  ['/api/profile', { profile: [] }, 'profile', { profile: {} }],
  ['/api/digest', { entries: {} }, 'digest', { entries: [] }],
  ['/api/canary', { events: {}, deploys: {} }, 'canary', { events: [] }],
  ['/api/queue', { queued: {} }, 'queue', { queued: [] }],
  ['/api/backlog', { items: {} }, 'backlog', { items: [] }],
  ['/api/fleet', { fleet: {} }, 'fleet', { fleet: [] }],
  ['/api/agent-runs', { runs: {} }, 'agentRuns', { runs: [] }],
  ['/api/telemetry', { ok: true }, 'telemetry', {
    gpu_temp_c: null, power_w: null, gpu_util_pct: null, tokens_per_sec: 0, tokens_ok: false, ok: false,
  }],
] as const)('normalizes a malformed optional response from %s', async (url, body, key, fallback) => {
  overrides[url] = body
  const result = await fetchSnapshot()
  expect(result[key]).toEqual(fallback)
})

test.each([
  ['/api/activity', { activity: [{ id: 'a', kind: 'engineer', status: 'running', detail: { tasks: {} } }] },
    'activity', { activity: [] }],
  ['/api/activity', { activity: [{ id: 'a', kind: 'engineer', status: 'running', detail: { stage: 7 } }] },
    'activity', { activity: [] }],
  ['/api/profile', { profile: { runs: {}, tool_counts: {} } }, 'profile', { profile: {} }],
  ['/api/metrics', { metrics: {}, summary: { success_rate_by_kind: { driver: 'all' } } },
    'metrics', { metrics: {} }],
  ['/api/metrics', { metrics: {}, slowest: [{ kind: 'driver', duration_s: 'slow' }] },
    'metrics', { metrics: {} }],
  ['/api/digest', { entries: [{ status: 'success', tasks: {} }] }, 'digest', { entries: [] }],
  ['/api/canary', { events: [], deploys: [{ commit: { short_id: 'a', subject: {}, body: '', author_name: '', commit_date: '' } }] },
    'canary', { events: [] }],
  ['/api/queue', { queued: [{ reasons: 'not-an-array' }] }, 'queue', { queued: [] }],
  ['/api/backlog', { items: [{ id: 'b', status: {} }] }, 'backlog', { items: [] }],
  ['/api/fleet', { fleet: [{ name: {}, port: 8000, up: true }] }, 'fleet', { fleet: [] }],
  ['/api/fleet', { fleet: [{ name: 'model', port: 8000, up: true, kv_pct: null }] },
    'fleet', { fleet: [] }],
  ['/api/agent-runs', { runs: [{ id: 'r', status: {}, has_trace: true, steps: 1 }] },
    'agentRuns', { runs: [] }],
  ['/api/agent-runs', { runs: [{ id: 'r', has_trace: true, steps: 1,
    agent_tokens: { BUILD: -1, GATE: 1.5, QA: Number.MAX_SAFE_INTEGER + 1 } }] },
    'agentRuns', { runs: [] }],
  ['/api/agent-runs', { runs: [{ id: 'r', has_trace: true, steps: 1,
    agent_tokens: { OTHER: 1 } }] }, 'agentRuns', { runs: [] }],
] as const)('fails soft when nested data from %s violates its render contract', async (url, body, key, fallback) => {
  overrides[url] = body
  const result = await fetchSnapshot()
  expect(result[key]).toEqual(fallback)
})

test('accepts representative nested payloads from every snapshot endpoint', async () => {
  Object.assign(overrides, {
    '/api/status': STATUS,
    '/api/goals': GOALS,
    '/api/activity': ACTIVITY,
    '/api/metrics': METRICS,
    '/api/profile': PROFILE,
    '/api/digest': DIGEST,
    '/api/canary': CANARY,
    '/api/queue': QUEUE,
    '/api/backlog': BACKLOG,
    '/api/fleet': FLEET,
    '/api/agent-runs': AGENT_RUNS,
    '/api/telemetry': TELEMETRY,
  })

  const result = await fetchSnapshot()
  expect(result).toEqual({
    status: STATUS, goals: GOALS, activity: ACTIVITY, metrics: METRICS,
    profile: PROFILE, digest: DIGEST, canary: CANARY, queue: QUEUE,
    backlog: BACKLOG, fleet: FLEET, agentRuns: AGENT_RUNS, telemetry: TELEMETRY,
  })
})

test('accepts the backend digest contract when an ordinary run has no phase', async () => {
  const digest = { entries: [{ status: 'success', phase: null }] }
  overrides['/api/digest'] = digest
  expect((await fetchSnapshot()).digest).toEqual(digest)
})

test.each([
  ['/api/status', { models: {} }],
  ['/api/goals', { goals: {} }],
  ['/api/goals', { goals: [{ id: 'g', counts: [] }] }],
])('rejects a malformed hard response from %s', async (url, body) => {
  overrides[url] = body
  await expect(fetchSnapshot()).rejects.toThrow(/invalid payload/i)
})

test('validates goal detail before exposing nested tasks', async () => {
  overrides['/api/goal?id=g2'] = DETAIL
  await expect(fetchGoalDetail('g2')).resolves.toEqual(DETAIL)

  overrides['/api/goal?id=g2'] = { id: 'g2', tasks: {} }
  await expect(fetchGoalDetail('g2')).rejects.toThrow(/invalid payload/i)
})

test('validates agent lanes before exposing string fields', async () => {
  overrides['/api/agent-lanes?id=e1'] = AGENT_LANES
  await expect(fetchAgentLanes('e1')).resolves.toEqual(AGENT_LANES)

  overrides['/api/agent-lanes?id=e1'] = { id: 'e1', build: { status: {} } }
  await expect(fetchAgentLanes('e1')).rejects.toThrow(/invalid payload/i)

  // a lane with present-but-null optional fields (e.g. the qa lane when QA didn't run) must be
  // ACCEPTED — null = "no value", not an invalid type. Previously this failed the whole modal.
  const withNullQa = { id: 'e1', title: null,
    build: { agent: 'MELCHIOR', role: 'BUILD', status: 'done' },
    gate: { agent: 'BALTHASAR', role: 'GATE', verdict: null, rounds: null },
    qa: { agent: 'CASPER', role: 'QA', outcome: null, status: null, test: null, output: null } }
  overrides['/api/agent-lanes?id=e1'] = withNullQa
  await expect(fetchAgentLanes('e1')).resolves.toEqual(withNullQa)
})

test.each([
  [503, { status: 'error', error: 'gateway unavailable' }, /503/],
  [200, { status: 'queued', job_id: '', position: 1 }, /invalid payload/i],
  [200, { status: 'queued', job_id: 'j1', position: true }, /invalid payload/i],
  [200, { status: 'done', job_id: 'j1', position: 1 }, /invalid payload/i],
  [200, { status: 'error', error: 7 }, /invalid payload/i],
] as const)('normalizes an invalid instruct submission (%s)', async (status, body, message) => {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' },
  }))

  const result = await instruct('build X')

  expect(result.status).toBe('error')
  expect(result.error).toMatch(message)
})

test('accepts a queued instruction submission and forwards cancellation', async () => {
  const controller = new AbortController()
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
    status: 'queued', job_id: 'job/one', position: 1,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

  await expect(instruct('build X', controller.signal)).resolves.toEqual({
    status: 'queued', job_id: 'job/one', position: 1,
  })
  expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal)

  fetchMock.mockImplementationOnce((_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener(
      'abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true },
    )
  }))
  const pending = instruct('build X', controller.signal)
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
})

test.each([
  ['queued', { status: 'queued', job_id: 'j1', result: null }],
  ['running', { status: 'running', job_id: 'j1', result: null }],
  ['done', { status: 'done', job_id: 'j1', result: { ok: true, final: 'done', plan: ['code'] } }],
  ['error', { status: 'error', job_id: 'j1', result: { ok: false, error: 'failed' } }],
] as const)('accepts a valid %s instruction status', async (expectedStatus, body) => {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }))
  await expect(pollInstruct('j1')).resolves.toMatchObject({ status: expectedStatus })
})

test.each([
  { status: 'waiting', job_id: 'j1', result: null },
  { status: 'done', job_id: 'j1', result: null },
  { status: 'done', job_id: 'j1', result: { ok: 'yes' } },
  { status: 'done', job_id: 'j1', result: { ok: true, plan: [7] } },
  { status: 'error', error: 7 },
])('normalizes malformed instruction status %#', async (body) => {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }))
  await expect(pollInstruct('j1')).resolves.toMatchObject({
    status: 'error', error: expect.stringMatching(/invalid payload/i),
  })
})

test('polling encodes the job id, checks HTTP status, and forwards cancellation', async () => {
  const controller = new AbortController()
  fetchMock.mockResolvedValueOnce(new Response('{}', { status: 502 }))

  await expect(pollInstruct('job/one ?', controller.signal)).resolves.toMatchObject({
    status: 'error', error: expect.stringMatching(/502/),
  })
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/instruct/job%2Fone%20%3F')
  expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal)
})

test('validates capabilities before exposing chip labels', async () => {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
    capabilities: ['code', 'gate'], lifecycle: {},
  }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  await expect(fetchCapabilities()).resolves.toMatchObject({ capabilities: ['code', 'gate'] })

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ capabilities: ['code', 7] }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }))
  await expect(fetchCapabilities()).rejects.toThrow(/invalid payload/i)

  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ capabilities: ['code', '   '] }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  }))
  await expect(fetchCapabilities()).rejects.toThrow(/invalid payload/i)
})

test('uses one batch signal and forwards caller cancellation', async () => {
  const controller = new AbortController()
  const signals: AbortSignal[] = []
  fetchMock.mockImplementation((_input, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal as AbortSignal
    signals.push(signal)
    signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
  }))

  const snapshot = fetchSnapshot(controller.signal)
  expect(fetchMock).toHaveBeenCalledTimes(Object.keys(VALID).length)
  expect(new Set(signals).size).toBe(1)
  expect(signals[0]).not.toBe(controller.signal)
  expect(signals[0].aborted).toBe(false)

  controller.abort()
  await expect(snapshot).rejects.toMatchObject({ name: 'AbortError' })
  expect(signals[0].aborted).toBe(true)
})

test('aborts sibling panel requests when a hard endpoint fails', async () => {
  const signals: AbortSignal[] = []
  fetchMock.mockImplementation((input, init) => {
    const signal = init?.signal as AbortSignal
    signals.push(signal)
    if (String(input) === '/api/status') return Promise.reject(new Error('status offline'))
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
    })
  })

  await expect(fetchSnapshot()).rejects.toThrow('status offline')
  expect(fetchMock).toHaveBeenCalledTimes(Object.keys(VALID).length)
  expect(new Set(signals).size).toBe(1)
  expect(signals[0].aborted).toBe(true)
})
