import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { MagiCore } from './MagiCore'
import type { AgentRunItem } from '../api'

afterEach(cleanup)
const run = (o: Partial<AgentRunItem>): AgentRunItem => ({ id: 'x', has_trace: true, steps: 1, kind: 'engineer', ...o })
// cores render in fixed order: [0]=BUILD, [1]=GATE, [2]=QA
const cores = (c: HTMLElement) => [...c.querySelectorAll('.core')]

test('renders the three coder-agent cores (build / gate / qa)', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'success', stage: 'done' })]} />)
  expect(cores(container).length).toBe(3)
  const t = container.textContent || ''
  for (const s of ['BUILD', 'GATE', 'QA']) expect(t).toMatch(s)
})

test('latest run passed → all three agreed', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'success', stage: 'done' })]} />)
  expect(cores(container).every((c) => c.classList.contains('agreed'))).toBe(true)
  expect(container.querySelector('.magi-hub')?.classList.contains('ok')).toBe(true)
})

// ── split vote (a rejected run attributes to the responsible agent) ──
test('gate-failed → BALTHASAR·GATE dissents, the other two agree (a 2-1 vote)', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'failed', stage: 'gate-failed' })]} />)
  const [melchior, balthasar, casper] = cores(container)
  expect(balthasar.classList.contains('dissent')).toBe(true)
  expect(melchior.classList.contains('agreed')).toBe(true)
  expect(casper.classList.contains('agreed')).toBe(true)
  expect(container.querySelectorAll('.core.dissent').length).toBe(1)
  expect(container.querySelector('.magi-hub')?.classList.contains('fail')).toBe(true)
})

test('build-failed → only MELCHIOR·BUILD dissents; qa/acceptance → only CASPER', () => {
  const { container: b } = render(<MagiCore runs={[run({ status: 'failed', stage: 'build-failed' })]} />)
  expect(cores(b)[0].classList.contains('dissent')).toBe(true)
  cleanup()
  for (const stage of ['acceptance-failed', 'guards-failed', 'qa-failed']) {
    const { container } = render(<MagiCore runs={[run({ status: 'failed', stage })]} />)
    expect(cores(container)[2].classList.contains('dissent'), stage).toBe(true)
    cleanup()
  }
})

test('an unknown/unattributed failure → all three dissent (unanimous reject)', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'failed', stage: 'error' })]} />)
  expect(cores(container).every((c) => c.classList.contains('dissent'))).toBe(true)
})

test('a partial run attributes its failed stage instead of appearing idle', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'partial', stage: 'build-failed' })]} />)
  const [melchior, balthasar, casper] = cores(container)
  expect(melchior.classList.contains('dissent')).toBe(true)
  expect(balthasar.classList.contains('agreed')).toBe(true)
  expect(casper.classList.contains('agreed')).toBe(true)
  expect(container.querySelector('.magi-hub')?.classList.contains('fail')).toBe(true)
})

test.each([
  ['failed', 'done'],
  ['success', 'gate-failed'],
  ['running', 'gate-failed'],
  ['error', null],
  [undefined, undefined],
])('fails closed for inconsistent or malformed terminal state %s/%s', (status, stage) => {
  const { container } = render(<MagiCore runs={[run({ status, stage })]} />)
  expect(cores(container).every((c) => c.classList.contains('dissent'))).toBe(true)
  expect(container.querySelector('.magi-hub')?.classList.contains('fail')).toBe(true)
})

// ── deliberation, driven by the LIVE run phase ──
test('deliberating with phase "building" → MELCHIOR·BUILD active, others pending', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'running' })]} phase="building" />)
  const [melchior, balthasar, casper] = cores(container)
  expect(melchior.classList.contains('active')).toBe(true)
  expect(balthasar.classList.contains('pending')).toBe(true)
  expect(casper.classList.contains('pending')).toBe(true)
  expect(container.querySelector('.magi-hub')?.classList.contains('run')).toBe(true)
})

test('phase "verifying-gate" and "strengthening-tests" → BALTHASAR·GATE active', () => {
  for (const phase of ['verifying-gate', 'strengthening-tests']) {
    const { container } = render(<MagiCore runs={[run({ status: 'running' })]} phase={phase} />)
    expect(cores(container)[1].classList.contains('active'), phase).toBe(true)
    cleanup()
  }
})

test('phase "acceptance" and "independent-qa" → CASPER·QA active', () => {
  for (const phase of ['acceptance', 'independent-qa']) {
    const { container } = render(<MagiCore runs={[run({ status: 'running' })]} phase={phase} />)
    expect(cores(container)[2].classList.contains('active'), phase).toBe(true)
    cleanup()
  }
})

test('deliberating with no/unknown phase → all three deliberating (the fallback loop)', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'running' })]} />)
  expect(cores(container).every((c) => c.classList.contains('deliberating'))).toBe(true)
})

test('no coder runs → all idle', () => {
  const { container } = render(<MagiCore runs={[]} />)
  expect(cores(container).every((c) => c.classList.contains('idle'))).toBe(true)
})

test('unavailable telemetry hides stale numeric values and names the state accessibly', () => {
  const { container } = render(<MagiCore runs={[]} telemetry={{
    gpu_temp_c: 90, power_w: 400, gpu_util_pct: 99, tokens_per_sec: 88.8,
    ok: false, tokens_ok: false,
  }} />)

  expect(container.querySelector('.magi-readout')?.textContent).toBe('GPU:—PWR:—UTIL:—TOK/S:—')
  expect(container.querySelector('.magi')?.getAttribute('aria-label')).toMatch(/telemetry unavailable/i)
})

test('available telemetry exposes every named metric in the MAGI accessible name', () => {
  const { container } = render(<MagiCore runs={[]} telemetry={{
    gpu_temp_c: 38, power_w: 110, gpu_util_pct: 72, tokens_per_sec: 12.34,
    ok: true, tokens_ok: true,
  }} />)
  const magi = container.querySelector('.magi')

  expect(container.querySelector('.magi-readout')?.textContent)
    .toBe('GPU:38°CPWR:110 WUTIL:72%TOK/S:12.3')
  expect(magi?.getAttribute('aria-label')).toMatch(/GPU temperature 38°C/i)
  expect(magi?.getAttribute('aria-label')).toMatch(/power 110 W/i)
  expect(magi?.getAttribute('aria-label')).toMatch(/GPU utilization 72%/i)
  expect(magi?.getAttribute('aria-label')).toMatch(/throughput 12\.3 tokens per second/i)
})

test('valid token telemetry remains visible when the independent GPU probe fails', () => {
  const { container } = render(<MagiCore runs={[]} telemetry={{
    gpu_temp_c: null, power_w: null, gpu_util_pct: null, tokens_per_sec: 88.8,
    ok: false, tokens_ok: true,
  }} />)
  expect(container.querySelector('.magi-readout')?.textContent)
    .toBe('GPU:—PWR:—UTIL:—TOK/S:88.8')
  expect(container.querySelector('.magi')?.getAttribute('aria-label'))
    .toMatch(/GPU telemetry unavailable.*throughput 88\.8 tokens per second/i)
})

test('core-kv text renders only on the ACTIVE core (not while deliberating) when codeKvPct is provided', () => {
  // active core should show KV; the shared pool value is attributed to the stage holding the model
  const { container: c1 } = render(<MagiCore runs={[run({ status: 'running' })]} phase="building" codeKvPct={42} />)
  expect(c1.querySelector('.core-kv')?.textContent).toBe('KV 42%')
  expect(c1.querySelectorAll('.core-kv').length).toBe(1)   // only the active core, not all three

  // deliberating (no known active stage) should show KV on NO core — it can't be attributed
  cleanup()
  const { container: c2 } = render(<MagiCore runs={[run({ status: 'running' })]} codeKvPct={55} />)
  expect(c2.querySelector('.core-kv')).toBeNull()

  // agreed (idle) should NOT show KV
  cleanup()
  const { container: c3 } = render(<MagiCore runs={[run({ status: 'success', stage: 'done' })]} codeKvPct={42} />)
  expect(c3.querySelector('.core-kv')).toBeNull()

  // idle should NOT show KV
  cleanup()
  const { container: c4 } = render(<MagiCore runs={[]} codeKvPct={42} />)
  expect(c4.querySelector('.core-kv')).toBeNull()

  // no codeKvPct → no KV text even when active
  cleanup()
  const { container: c5 } = render(<MagiCore runs={[run({ status: 'running' })]} phase="building" />)
  expect(c5.querySelector('.core-kv')).toBeNull()
})

test('interactive cores and hub expose names and activate from Enter or Space', () => {
  const onCoreClick = vi.fn()
  const onHubClick = vi.fn()
  const { container } = render(
    <MagiCore runs={[]} onCoreClick={onCoreClick} onHubClick={onHubClick} />,
  )
  const core = cores(container)[0]
  expect(core.getAttribute('role')).toBe('button')
  expect(core.getAttribute('tabindex')).toBe('0')
  expect(core.getAttribute('aria-label')).toMatch(/BUILD/i)
  fireEvent.keyDown(core, { key: 'Enter' })
  fireEvent.keyDown(core, { key: ' ' })
  expect(onCoreClick).toHaveBeenCalledTimes(2)

  const hub = container.querySelector('.magi-hub') as SVGGElement
  expect(hub.getAttribute('role')).toBe('button')
  expect(hub.getAttribute('tabindex')).toBe('0')
  expect(hub.getAttribute('aria-label')).toMatch(/MAGI.*subagent lanes/i)
  fireEvent.keyDown(hub, { key: 'Enter' })
  expect(onHubClick).toHaveBeenCalledTimes(1)
})
