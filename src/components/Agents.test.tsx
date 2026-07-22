import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { installFetch } from '../__tests__/testutils'
import { Agents } from './Agents'
import { ModalProvider } from '../hooks/useModal'
import type { Snapshot } from '../api'

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

async function ready() {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#fleet-strip .model').length).toBeGreaterThan(0))
}

test('fleet strip shows one entry per model plus the gateway/appliance services', async () => {
  await ready()
  const models = document.querySelectorAll('#fleet-strip .model:not(.svc-chip)')
  expect(models.length).toBe(5)                              // five served models in the fixture
  const strip = document.getElementById('fleet-strip') as HTMLElement
  expect(strip.textContent).toMatch(/code/)                  // the code model by name
  expect(strip.textContent).toMatch(/embed/)
  // the gateway + appliance service chips ride in the same strip, same chip style
  expect(strip.querySelectorAll('.model.svc-chip').length).toBe(2)
  expect(strip.textContent).toMatch(/Gateway/)
  expect(strip.textContent).toMatch(/Appliance/)
  // health is reflected structurally: at least one up and one down model are distinguishable
  expect(strip.querySelectorAll('.model.up').length).toBeGreaterThan(0)
  expect(strip.querySelectorAll('.model.down').length).toBeGreaterThan(0)
})

test('clicking a MAGI core opens that agent\'s run list in the modal (newest-first)', async () => {
  await ready()
  await userEvent.click(document.querySelector('.magi .core') as HTMLElement)   // first core = BUILD
  await waitFor(() => expect(document.getElementById('modal')?.hidden).toBe(false))
  const body = document.getElementById('modal-body') as HTMLElement
  expect(body.textContent).toMatch(/BUILD/)                    // the clicked subagent
  const rows = body.querySelectorAll('.magi-task-list .task')
  expect(rows.length).toBe(2)
  expect(rows[0].textContent).toMatch(/fleet-status provider/)    // newest run first
  expect(rows[0].textContent).toMatch(/engineer/)
})

test('drilling into a run shows THAT agent\'s lane (first core = MELCHIOR·BUILD → the diff)', async () => {
  await ready()
  await userEvent.click(document.querySelector('.magi .core') as HTMLElement)   // BUILD (build)
  await waitFor(() => expect(document.querySelector('#modal-body .magi-task-list .task')).not.toBeNull())
  await userEvent.click(document.querySelector('#modal-body .magi-task-list .task') as HTMLElement)
  // AgentLane fetches /api/agent-lanes and shows the BUILD lane (the diff), not the shared transcript
  await waitFor(() => expect(document.getElementById('modal-body')?.textContent).toMatch(/load_run/))
  expect(document.getElementById('modal-body')?.textContent).toMatch(/BUILD/)
})

test('telemetry appears once in the MAGI readout without a legacy duplicate row', () => {
  const WITH_TELEMETRY = { status: null, goals: null, activity: null, metrics: null, profile: null,
    digest: null, canary: null, queue: null, backlog: null,
    fleet: { fleet: [] }, agentRuns: { runs: [] },
    telemetry: { gpu_temp_c: 38, power_w: 10.5, gpu_util_pct: 0, tokens_per_sec: 12.3, tokens_ok: true, ok: true } }
  render(<ModalProvider><Agents data={WITH_TELEMETRY} /></ModalProvider>)
  const readout = document.querySelector('.magi-readout') as HTMLElement
  expect(readout.textContent).toContain('38°C')
  expect(readout.textContent).toContain('10.5 W')
  expect(readout.textContent).toContain('UTIL:0%')
  expect(readout.textContent).toContain('TOK/S:12.3')
  expect(document.getElementById('telemetry-row')).toBeNull()
  expect((document.body.textContent?.match(/38°C/g) ?? []).length).toBe(1)
})

test('fleet strip no longer shows kv_pct inside model chips — KV moved to MAGI cores', () => {
  const WITH_KV = { status: null, goals: null, activity: null, metrics: null, profile: null,
    digest: null, canary: null, queue: null, backlog: null,
    fleet: { fleet: [{ name: 'code', port: 8000, role: 'code', up: true, running: 1, kv_pct: 42 }] },
    agentRuns: { runs: [] }, telemetry: null }
  render(<ModalProvider><Agents data={WITH_KV} /></ModalProvider>)
  const strip = document.getElementById('fleet-strip') as HTMLElement
  expect(strip.textContent).not.toContain('42%')
  expect(strip.textContent).toContain('code')
})

test('empty states render when there is no fleet or run history', async () => {
  const EMPTY = { status: null, goals: null, activity: null, metrics: null, profile: null,
    digest: null, canary: null, queue: null, backlog: null,
    fleet: { fleet: [] }, agentRuns: { runs: [] }, telemetry: null }
  render(<ModalProvider><Agents data={EMPTY} /></ModalProvider>)
  expect(document.querySelectorAll('#fleet-strip .model:not(.svc-chip)').length).toBe(0)   // no fleet models
  expect(document.querySelectorAll('#fleet-strip .model.svc-chip').length).toBe(2)         // services always shown
  await userEvent.click(document.querySelector('.magi .core') as HTMLElement)
  await waitFor(() => expect(document.getElementById('modal-body')?.textContent).toMatch(/no runs/i))
})

test('a live coder overrides earlier terminal activity while the core modal keeps agent run history', async () => {
  const data: Snapshot = {
    status: null, goals: null, metrics: null, profile: null, digest: null, canary: null,
    queue: null, backlog: null, fleet: { fleet: [] }, telemetry: null,
    activity: { activity: [
      { id: 'terminal-run', kind: 'engineer', status: 'success', title: 'terminal activity' },
      { id: 'live-run', kind: 'engineer', status: 'running', title: 'live activity',
        detail: { phase: 'building' } },
    ] },
    agentRuns: { runs: [{
      id: 'archived-run', kind: 'engineer', status: 'success', stage: 'done',
      title: 'archived modal run', has_trace: true, steps: 3,
    }] },
  }
  render(<ModalProvider><Agents data={data} /></ModalProvider>)

  expect(document.querySelectorAll('.magi .core')[0].classList.contains('active')).toBe(true)
  await userEvent.click(document.querySelector('.magi .core') as HTMLElement)
  await waitFor(() => expect(document.getElementById('modal-body')?.textContent).toContain('archived modal run'))
  expect(document.getElementById('modal-body')?.textContent).not.toContain('live activity')
})

test('terminal MAGI state uses the newest agent-run stage for split attribution', () => {
  const data: Snapshot = {
    status: null, goals: null, metrics: null, profile: null, digest: null, canary: null,
    queue: null, backlog: null, fleet: { fleet: [] }, telemetry: null,
    activity: { activity: [
      { id: 'newer', kind: 'engineer', status: 'failed', title: 'terminal activity', updated: 20 },
    ] },
    agentRuns: { runs: [
      { id: 'older', kind: 'engineer', status: 'success', stage: 'done', updated: 10,
        title: 'older run', has_trace: true, steps: 2 },
      { id: 'newer', kind: 'engineer', status: 'failed', stage: 'gate-failed', updated: 20,
        title: 'newer run', has_trace: true, steps: 3 },
    ] },
  }
  render(<ModalProvider><Agents data={data} /></ModalProvider>)

  const cores = document.querySelectorAll('.magi .core')
  expect(cores[0].classList.contains('agreed')).toBe(true)
  expect(cores[1].classList.contains('dissent')).toBe(true)
  expect(cores[2].classList.contains('agreed')).toBe(true)
})

test('newer terminal activity wins over stale staged history', () => {
  const data: Snapshot = {
    status: null, goals: null, metrics: null, profile: null, digest: null, canary: null,
    queue: null, backlog: null, fleet: { fleet: [] }, telemetry: null,
    activity: { activity: [
      { id: 'newer', kind: 'engineer', status: 'failed', title: 'new failure', updated: 30 },
    ] },
    agentRuns: { runs: [{
      id: 'older', kind: 'engineer', status: 'success', stage: 'done', updated: 20,
      title: 'stale success', has_trace: true, steps: 3,
    }] },
  }
  render(<ModalProvider><Agents data={data} /></ModalProvider>)

  const cores = document.querySelectorAll('.magi .core')
  expect([...cores].every((core) => core.classList.contains('dissent'))).toBe(true)
})

test('an aborted activity observation overrides the same stale staged running row', () => {
  const data: Snapshot = {
    status: null, goals: null, metrics: null, profile: null, digest: null, canary: null,
    queue: null, backlog: null, fleet: { fleet: [] }, telemetry: null,
    activity: { activity: [
      { id: 'orphan', kind: 'driver', status: 'aborted', title: 'orphan', updated: 20 },
    ] },
    agentRuns: { runs: [{
      id: 'orphan', kind: 'driver', status: 'running', updated: 20,
      title: 'stale staged row', has_trace: true, steps: 3,
    }] },
  }
  render(<ModalProvider><Agents data={data} /></ModalProvider>)

  const cores = document.querySelectorAll('.magi .core')
  expect([...cores].every((core) => core.classList.contains('idle'))).toBe(true)
  expect(document.querySelector('.magi-hub')?.classList.contains('idle')).toBe(true)
})

test('terminal activity remains fail-closed without usable staged history', () => {
  const histories: Snapshot['agentRuns'][] = [
    null,
    { runs: [{ id: 'task', kind: 'task', status: 'success', stage: 'done', updated: 30,
      has_trace: false, steps: 0 }] },
  ]

  for (const agentRuns of histories) {
    const data: Snapshot = {
      status: null, goals: null, metrics: null, profile: null, digest: null, canary: null,
      queue: null, backlog: null, fleet: { fleet: [] }, telemetry: null,
      activity: { activity: [
        { id: 'older', kind: 'engineer', status: 'success', updated: 10 },
        { id: 'newer', kind: 'engineer', status: 'failed', updated: 20 },
      ] },
      agentRuns,
    }
    const { container, unmount } = render(<ModalProvider><Agents data={data} /></ModalProvider>)
    const cores = container.querySelectorAll('.magi .core')
    expect([...cores].every((core) => core.classList.contains('dissent'))).toBe(true)
    unmount()
  }
})

test.each([
  [{ used_gib: 0, total_gib: 0 }, '0%'],
  [{ used_gib: 5, total_gib: 2 }, '100%'],
  [{ used_gib: -1, total_gib: 2 }, '0%'],
])('clamps invalid memory gauge boundaries for %j', (memory, expectedPercent) => {
  const data: Snapshot = {
    status: { models: [], gateway: { up: true }, appliance: { up: true }, memory },
    goals: null, activity: null, metrics: null, profile: null, digest: null, canary: null,
    queue: null, backlog: null, fleet: { fleet: [] }, agentRuns: { runs: [] }, telemetry: null,
  }
  render(<ModalProvider><Agents data={data} /></ModalProvider>)
  expect(document.getElementById('mem-n')?.textContent).toContain(`· ${expectedPercent}`)
  expect((document.getElementById('mem-bar') as HTMLElement).style.width).toBe(expectedPercent)
})

test('#h-count element exists but does not contain "models up"', async () => {
  await ready()
  const hCount = document.getElementById('h-count')
  expect(hCount).not.toBeNull()
  expect(hCount?.textContent).not.toContain('models up')
})

test('the Instructions button sits under the MAGI graphic, not in the header', async () => {
  await ready()
  // no longer in the header
  expect(document.querySelector('header .instruct-btn')).toBeNull()
  const magi = document.querySelector('.magi') as HTMLElement
  const btn = document.querySelector('.instruct-btn') as HTMLElement
  expect(btn).not.toBeNull()
  // it lives in the same card as the MAGI graphic...
  expect(btn.closest('.card')).toBe(magi.closest('.card'))
  // ...and comes AFTER the graphic in document order (i.e. underneath it)
  expect(magi.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // clicking it opens the INSTRUCTIONS modal
  await userEvent.click(btn)
  await waitFor(() => expect(document.getElementById('modal')?.hidden).toBe(false))
  expect(document.getElementById('modal-title')?.textContent).toMatch(/INSTRUCTIONS/i)
})
