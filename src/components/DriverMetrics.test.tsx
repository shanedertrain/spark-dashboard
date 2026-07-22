import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import App from '../App'
import { DriverMetrics } from './DriverMetrics'
import { installFetch } from '../__tests__/testutils'
import type { Snapshot } from '../api'

// Behavior gate for the Driver metrics panel — ported from the old jsdom oracle
// ("driver metrics panel shows success rate and means"). Contract: data.metrics.metrics
// { count, successes, success_rate, mean_wall_s, mean_completion_tokens, mean_steps }.

const EMPTY: Snapshot = {
  status: null, goals: null, activity: null, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null, fleet: null, agentRuns: null,
  telemetry: null,
}

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('driver metrics panel shows success rate and means', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#metrics-row .svc').length).toBeGreaterThan(0))
  const text = document.getElementById('metrics-row')?.textContent || ''
  expect(text).toMatch(/Success/)
  expect(text).toMatch(/67%/)     // 0.6667 -> 67%
  expect(text).toMatch(/2\/3/)    // successes/count
  expect(text).toMatch(/12\.3s/)
  expect(text).toMatch(/456/)
  expect(text).toMatch(/7\.5/)
  expect(document.getElementById('m-count')?.textContent).toMatch(/3 runs/)
})

test.each([
  [{ count: 3, success_rate: 2 }, '100% (0/3)'],
  [{ count: 3, successes: 1, success_rate: -1 }, '0% (1/3)'],
])('clamps malformed success metrics %j', (metrics, expected) => {
  render(<DriverMetrics data={{ ...EMPTY, metrics: { metrics } }} />)
  expect(document.getElementById('metrics-row')?.textContent).toContain(expected)
})

test('driver metrics shows an empty state with no runs', () => {
  render(<DriverMetrics data={{ ...EMPTY, metrics: { metrics: {} } }} />)
  expect(document.getElementById('metrics-row')?.textContent).toMatch(/No runs/i)
})
