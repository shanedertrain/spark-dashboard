import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { installFetch } from '../__tests__/testutils'

// Behavior gate for the Deploys panel: per-deploy commit id + subject + status, and click -> a modal
// with the full commit details. Contract: data.canary ({ last, events, deploys[] }); deploys are
// newest-first, each { merge_sha, healthy, rolled_back, detail, commit }.

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

async function ready() {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#canary-list .task').length).toBeGreaterThan(0))
}

test('lists each deploy with its commit id + subject, newest-first; count shows last outcome', async () => {
  await ready()
  const rows = document.querySelectorAll('#canary-list .task')
  expect(rows.length).toBe(2)                                   // two deploys in the fixture
  expect(rows[0].textContent).toMatch(/bbb222/)                 // newest deploy's short commit id
  expect(rows[0].textContent).toMatch(/flaky metric change/)    // its commit subject
  expect(rows[1].textContent).toMatch(/add retry backoff helper/)
  expect(document.getElementById('cy-count')?.textContent).toMatch(/rolled back/)  // last outcome
})

test('each deploy shows its deploy time beside the status', async () => {
  await ready()
  const rows = document.querySelectorAll('#canary-list .task')
  expect(rows[0].textContent).toMatch(/2026-07-17 08:05/)   // deployed_at, formatted
  expect(rows[1].textContent).toMatch(/2026-07-16 20:03/)
})

test('a rolled-back deploy is visibly marked', async () => {
  await ready()
  const rows = document.querySelectorAll('#canary-list .task')
  // the newest deploy rolled back — its row carries a rolled-back/unhealthy signal
  expect(rows[0].textContent?.toLowerCase()).toMatch(/rolled back|unhealthy/)
})

test('clicking a deploy opens a modal with the full commit details', async () => {
  await ready()
  await userEvent.click(document.querySelector('#canary-list .task') as HTMLElement)
  await waitFor(() => {
    const modal = document.getElementById('modal') as HTMLElement
    return expect(modal.hidden === false
      && /flaky metric change/.test(document.getElementById('modal-body')?.textContent || '')).toBeTruthy()
  })
  const body = document.getElementById('modal-body')?.textContent || ''
  expect(body).toMatch(/flaky metric change/)     // subject
  expect(body).toMatch(/spark-engineer/)          // author
  expect(body).toMatch(/full body here/)          // full commit body
})

test('expanding Deploys does not duplicate the list id', async () => {
  await ready()
  const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('#canary-list')) as HTMLElement
  await userEvent.click(card.querySelector('.expand-btn') as HTMLButtonElement)
  await waitFor(() => expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false))
  expect(document.querySelectorAll('#canary-list').length).toBe(1)          // id-free expand body
  expect(document.getElementById('modal-body')?.textContent).toMatch(/flaky metric change/)
})

test('falls back to an empty state with no deploys', async () => {
  const { Deploys } = await import('./Deploys')
  const { ModalProvider } = await import('../hooks/useModal')
  const EMPTY = { status: null, goals: null, activity: null, metrics: null, profile: null,
    digest: null, canary: null, queue: null, backlog: null, fleet: null, agentRuns: null,
    telemetry: null }
  render(<ModalProvider><Deploys data={{ ...EMPTY, canary: { events: [], deploys: [] } }} /></ModalProvider>)
  expect(document.getElementById('canary-list')?.textContent).toMatch(/No deploys yet/i)
})
