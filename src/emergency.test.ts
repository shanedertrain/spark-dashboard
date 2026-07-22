import { expect, test } from 'vitest'
import { emergencyActive } from './emergency'
import type { Snapshot } from './api'

// Gate for emergency mode (operator-authored). Emergency = the CORE stack is degraded: the
// load-bearing CODER model (port 8000) is down, or the gateway is down, or the appliance is down.
// Crucially, ON-DEMAND models (OCR :8001, Embedding :8002, VL :8003) are normally down — they load
// on demand — so their being down is STEADY STATE, not an emergency. (Learned from real /api/status:
// the first cut fired constantly because it treated any down model as an emergency.) A non-empty
// exception queue is likewise routine review, not an emergency.
const snap = (status: unknown): Snapshot =>
  ({ status, goals: null, activity: null, metrics: null, profile: null, digest: null,
     canary: null, queue: null, backlog: null, fleet: null, agentRuns: null } as unknown as Snapshot)

const healthy = {
  host: 's',
  models: [{ name: 'coder', port: 8000, up: true }, { name: 'ocr', port: 8001, up: false },
           { name: 'embed', port: 8002, up: false }],   // on-demand models down = normal
  gateway: { up: true }, appliance: { up: true }, memory: { used_gib: 1, total_gib: 2 },
}

test('no emergency when the coder is up (on-demand models down is normal)', () => {
  expect(emergencyActive(snap(healthy))).toBe(false)
})

test('emergency when the coder model (:8000) is down', () => {
  expect(emergencyActive(snap({ ...healthy,
    models: [{ name: 'coder', port: 8000, up: false }] }))).toBe(true)
})

test('emergency when the gateway is down', () => {
  expect(emergencyActive(snap({ ...healthy, gateway: { up: false } }))).toBe(true)
})

test('emergency when the appliance is down', () => {
  expect(emergencyActive(snap({ ...healthy, appliance: { up: false } }))).toBe(true)
})

test('no emergency when status has not loaded yet (null)', () => {
  expect(emergencyActive(snap(null))).toBe(false)
})

test('emergency when loaded status omits the required coder', () => {
  expect(emergencyActive(snap({ ...healthy,
    models: [{ name: 'embed', port: 8002, up: true }] }))).toBe(true)
})

test.each([
  [[{ name: 'first', port: 8000, up: true }, { name: 'second', port: 8000, up: false }]],
  [[{ name: 'first', port: 8000, up: false }, { name: 'second', port: 8000, up: true }]],
])('emergency for contradictory duplicate coder records regardless of order', (models) => {
  expect(emergencyActive(snap({ ...healthy, models }))).toBe(true)
})

test.each(['gateway', 'appliance'] as const)(
  'emergency when loaded status omits required %s health',
  (service) => {
    const status: Partial<typeof healthy> = { ...healthy }
    delete status[service]
    expect(emergencyActive(snap(status))).toBe(true)
  },
)
