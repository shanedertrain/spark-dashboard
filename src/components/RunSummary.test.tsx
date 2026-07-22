import { afterEach, expect, test } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { RunSummary } from './RunSummary'
import type { Snapshot } from '../api'

const EMPTY: Snapshot = {
  status: null, goals: null, activity: null, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null, fleet: null,
  agentRuns: null, telemetry: null,
}

afterEach(() => cleanup())

test('run summary panel renders per-kind rates, percentiles, throughput and slowest', () => {
  const data: Snapshot = {
    ...EMPTY,
    metrics: {
      metrics: {},
      summary: {
        success_rate_by_kind: { driver: 1.0, engineer: 0.5 },
        throughput_per_hour_24h: 3,
        token_efficiency: 12.5,
        wall_time_percentiles: { '50': 40, '90': 120, '99': 200 },
      },
      slowest: [{ kind: 'snippet', duration_s: 321 }],
    },
  }
  render(<RunSummary data={data} />)
  const t = document.getElementById('run-summary')?.textContent || ''
  expect(t).toMatch(/driver/); expect(t).toMatch(/100%/)
  expect(t).toMatch(/engineer/); expect(t).toMatch(/50%/)
  expect(t).toMatch(/p50/); expect(t).toMatch(/40/)
  expect(t).toMatch(/p90/); expect(t).toMatch(/120/)
  expect(t).toMatch(/p99/); expect(t).toMatch(/200/)
  expect(t).toMatch(/3\/h/)
  // slowest row must render from data.metrics.slowest (value + kind are unique here)
  expect(t).toMatch(/slow:snippet/)
  expect(t).toMatch(/321/)
  expect(document.getElementById('rs-count')?.textContent).toMatch(/2 kinds/)
})

test('run summary shows an empty state with no summary', () => {
  render(<RunSummary data={{ ...EMPTY, metrics: { metrics: {} } }} />)
  expect(document.getElementById('run-summary')?.textContent).toMatch(/No runs/i)
})