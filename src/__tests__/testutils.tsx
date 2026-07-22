import { vi } from 'vitest'
import * as fx from './fixtures'

// Routes a URL to its canned fixture, mirroring the old jsdom fakeFetch(). Order matters:
// /api/goals must be matched before /api/goal.
export function fixtureFor(url: string): unknown {
  const u = String(url)
  if (u.startsWith('/api/status')) return fx.STATUS
  if (u.startsWith('/api/activity')) return fx.ACTIVITY
  if (u.startsWith('/api/metrics')) return fx.METRICS
  if (u.startsWith('/api/profile')) return fx.PROFILE
  if (u.startsWith('/api/digest')) return fx.DIGEST
  if (u.startsWith('/api/canary')) return fx.CANARY
  if (u.startsWith('/api/queue')) return fx.QUEUE
  if (u.startsWith('/api/backlog')) return fx.BACKLOG
  if (u.startsWith('/api/goals')) return fx.GOALS
  if (u.startsWith('/api/goal')) return fx.DETAIL
  if (u.startsWith('/api/fleet')) return fx.FLEET
  // agent-runs must be matched before agent-run (the drill-in detail route is
  // /api/agent-run?id=&mode=; /api/agent-runs is the history list)
  if (u.startsWith('/api/agent-lanes')) return fx.AGENT_LANES
  if (u.startsWith('/api/agent-runs')) return fx.AGENT_RUNS
  if (u.startsWith('/api/agent-run')) return u.includes('mode=full') ? fx.AGENT_RUN_FULL : fx.AGENT_RUN_CLEAN
  if (u.startsWith('/api/telemetry')) return fx.TELEMETRY
  if (u.startsWith('/api/log')) return { found: false }
  throw new Error(`Unhandled test route: ${u}`)
}

export interface FetchStub {
  /** every JSON body POSTed to /api/approve, in order */
  approvePosts: Array<Record<string, unknown>>
  /** every requested URL, in order */
  requests: string[]
}

// Installs a global fetch stub over the fixtures and a matchMedia stub (light theme). Returns a
// handle exposing captured approve POSTs. Call in beforeEach; vi.restoreAllMocks() in afterEach.
export function installFetch(): FetchStub {
  const handle: FetchStub = { approvePosts: [], requests: [] }
  vi.stubGlobal('fetch', (url: string, opts?: RequestInit) => {
    const u = String(url)
    handle.requests.push(u)
    if (u.startsWith('/api/approve')) {
      handle.approvePosts.push(JSON.parse((opts?.body as string) || '{}'))
      return Promise.resolve(new Response(JSON.stringify(
        { ok: true, branch: 'si/clean', merged: true, tested: 'pass', deployed: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }))
    }
    return Promise.resolve(new Response(JSON.stringify(fixtureFor(u)),
      { status: 200, headers: { 'Content-Type': 'application/json' } }))
  })
  if (!window.matchMedia) {
    vi.stubGlobal('matchMedia', () => ({
      matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    }))
  }
  // The Approve & deploy flow guards on window.confirm(); auto-accept it in tests (as the old
  // jsdom oracle did with window.confirm = () => true).
  vi.stubGlobal('confirm', () => true)
  return handle
}
