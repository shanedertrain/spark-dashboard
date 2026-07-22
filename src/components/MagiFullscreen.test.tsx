import { afterEach, expect, test } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Agents } from './Agents'
import { ModalProvider } from '../hooks/useModal'
import type { Snapshot } from '../api'

const DATA = {
  status: { host: 'h', models: [], gateway: {}, appliance: {}, memory: { used_gib: 10, total_gib: 100 } },
  goals: null, activity: { activity: [] }, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null,
  fleet: { fleet: [{ name: 'code', port: 8000, role: 'code', up: true, kv_pct: 42 }] },
  agentRuns: { runs: [] }, telemetry: null,
} as unknown as Snapshot

afterEach(() => cleanup())

test('fullscreen is a focus-contained dialog with graphic-only content and restores its trigger', async () => {
  const user = userEvent.setup()
  render(<ModalProvider><Agents data={DATA} /></ModalProvider>)
  expect(document.getElementById('magi-fullscreen')).toBeNull()
  const trigger = document.getElementById('magi-fullscreen-btn') as HTMLButtonElement
  trigger.focus()
  await user.click(trigger)
  const fs = document.getElementById('magi-fullscreen') as HTMLElement
  expect(fs).not.toBeNull()
  expect(fs.getAttribute('role')).toBe('dialog')
  expect(fs.getAttribute('aria-modal')).toBe('true')
  expect(fs.getAttribute('aria-label')).toBe('MAGI full screen')
  expect(fs.querySelector('.magi')).not.toBeNull()          // the graphic IS shown
  expect(fs.querySelector('#fleet-strip')).toBeNull()        // no fleet strip
  expect(fs.querySelector('#telemetry-row')).toBeNull()      // no telemetry
  expect(fs.textContent || '').not.toMatch(/Unified memory/) // no memory stat
  const close = document.getElementById('magi-fullscreen-close') as HTMLButtonElement
  expect(document.activeElement).toBe(close)
  await user.tab()
  expect(document.activeElement).toBe(close)
  await user.keyboard('{Escape}')
  expect(document.getElementById('magi-fullscreen')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})

test('fullscreen close control exits and restores focus', async () => {
  const user = userEvent.setup()
  render(<ModalProvider><Agents data={DATA} /></ModalProvider>)
  const trigger = document.getElementById('magi-fullscreen-btn') as HTMLButtonElement
  await user.click(trigger)

  await user.click(document.getElementById('magi-fullscreen-close') as HTMLButtonElement)

  expect(document.getElementById('magi-fullscreen')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})
