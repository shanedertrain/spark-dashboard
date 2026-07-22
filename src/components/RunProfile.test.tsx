import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import App from '../App'
import { RunProfile } from './RunProfile'
import { installFetch } from '../__tests__/testutils'
import type { Snapshot } from '../api'

// Behavior gate for the Run profile panel — ported from the old jsdom oracle
// ("run profile panel shows tool usage and failed steps"). Contract: data.profile.profile
// { runs, status_counts, tool_counts, total_failed_steps }; tools shown most-used first.

const EMPTY: Snapshot = {
  status: null, goals: null, activity: null, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null, fleet: null, agentRuns: null,
  telemetry: null,
}

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('run profile panel shows tool usage and failed steps, most-used first', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#profile-tools .task').length).toBeGreaterThan(0))
  const summary = document.getElementById('profile-row')?.textContent || ''
  expect(summary).toMatch(/33/)            // total tool calls 20+8+5
  expect(summary).toMatch(/Failed steps/)
  const rows = document.querySelectorAll('#profile-tools .task')
  expect(rows[0].textContent).toMatch(/read_file/)   // most-used first
  expect(rows[0].textContent).toMatch(/20/)
  expect(document.getElementById('p-count')?.textContent).toMatch(/4 runs/)
})

test('run profile shows an empty state with no profiled runs', () => {
  render(<RunProfile data={{ ...EMPTY, profile: { profile: {} } }} />)
  expect(document.getElementById('profile-row')?.textContent).toMatch(/No profiled runs/i)
})
