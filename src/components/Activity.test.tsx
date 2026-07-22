import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { Activity } from './Activity'
import { ModalProvider } from '../hooks/useModal'
import { installFetch, type FetchStub } from '../__tests__/testutils'
import { ACTIVITY } from '../__tests__/fixtures'
import type { ActivityItem, Snapshot } from '../api'

// Behavior gate for the merged Activity panel — the one run-to-completion feed. Keeps the old
// Activity behavior (kind chip + status badge, strict newest-first, live phase line, cap-at-5/
// scroll, click -> detail modal) AND folds in the former Digest's review/approve behavior as an
// overlay keyed by run id (review flag + gate/guard meta, Approve only on a completed mergeable
// run, approve POST -> deployed).

const EMPTY: Snapshot = {
  status: null, goals: null, activity: null, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null, fleet: null, agentRuns: null,
  telemetry: null,
}

function renderActivity(list: unknown) {
  // data.activity is the { activity: [...] } wrapper (matching the /api/activity contract), NOT the
  // bare array — the component reads data.activity.activity.
  return render(
    <ModalProvider>
      <Activity data={{ ...EMPTY, activity: { activity: list as ActivityItem[] } }} />
    </ModalProvider>,
  )
}

let fetchStub: FetchStub
beforeEach(() => { fetchStub = installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('renders each run with a kind chip and status badge', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list .task').length).toBe(4))
  expect(document.querySelector('#activity-list .kind')).not.toBeNull()
  expect(document.querySelector('#activity-list .badge.running')).not.toBeNull()
})

test('renders newest-first and shows a live phase line for running work', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list .task').length).toBe(4))
  const rows = document.querySelectorAll('#activity-list .task')
  // strict newest-first by updated: a4 (300) > e2 (200) > d1 (100) > e1 (000)
  expect(rows[0].textContent).toMatch(/ship retry backoff/)
  expect(rows[1].textContent).toMatch(/self-improve runstats/)
  expect(rows[2].textContent).toMatch(/fix the linter/)
  expect(rows[3].textContent).toMatch(/add stats tool/)
  // the running engineer run renders as a human phase line
  expect(rows[1].textContent).toMatch(/task 2\/3/)
  expect(rows[1].textContent).toMatch(/verifying gate/)
  expect(rows[1].textContent).toMatch(/aggregate_profiles/)
})

test('overlays the review flag and per-task gate/guard on a run needing review', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list .task').length).toBe(4))
  const e1 = [...document.querySelectorAll('#activity-list .task')]
    .find((r) => /add stats tool/.test(r.textContent || '')) as HTMLElement
  expect(e1.textContent).toMatch(/review/)                  // review flag from the digest overlay
  expect(e1.textContent).toMatch(/adequate\/clean/)         // per-task gate/guard surfaced
})

test('shows Approve & deploy ONLY on a completed, mergeable run', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list .task').length).toBe(4))
  const btns = document.querySelectorAll('#activity-list button')
  expect(btns.length).toBe(1)                               // only the mergeable 'a4' run
  expect(btns[0].textContent).toMatch(/Approve & deploy/)
  const a4 = [...document.querySelectorAll('#activity-list .task')]
    .find((r) => /ship retry backoff/.test(r.textContent || ''))
  expect(a4?.querySelector('button')).not.toBeNull()
})

test('clicking Approve POSTs the branch and shows the deployed result (not the row modal)', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list button').length).toBe(1))
  const btn = document.querySelector('#activity-list button') as HTMLButtonElement
  await userEvent.click(btn)
  await waitFor(() => expect(btn.textContent).toMatch(/deployed/))
  expect(fetchStub.approvePosts).toEqual([{ branch: 'si/clean' }])
  expect(btn.textContent).toMatch(/✓ deployed/)
  expect((document.getElementById('modal') as HTMLElement).hidden).toBe(true)  // stopPropagation: no modal
})

test('does not cap with 5 or fewer items', () => {
  const five = [...ACTIVITY.activity,
    { id: 'fifth', kind: 'driver', title: 'fifth', status: 'done', updated: 1751999999 }]
  renderActivity(five)                                    // exact boundary -> no cap
  const list = document.getElementById('activity-list') as HTMLElement
  expect(list.classList.contains('capped')).toBe(false)
  expect(list.style.maxHeight).toBe('')
})

test('digest approval overlays do not cross activity-source identity boundaries', () => {
  const duplicateId = [
    { id: 'same', source: 'activity', kind: 'engineer', title: 'legit run', status: 'success', updated: 2 },
    { id: 'same', source: 'appliance', kind: 'task', title: 'unrelated task', status: 'done', updated: 1 },
  ] as ActivityItem[]
  const { container } = render(
    <ModalProvider>
      <Activity data={{ ...EMPTY, activity: { activity: duplicateId }, digest: { entries: [
        { id: 'same', status: 'success', mergeable: true, branch: 'si/legit', needs_review: true },
      ] } }} />
    </ModalProvider>,
  )
  const rows = [...container.querySelectorAll('#activity-list .task')]
  const legit = rows.find((row) => row.textContent?.includes('legit run'))
  const unrelated = rows.find((row) => row.textContent?.includes('unrelated task'))
  expect(legit?.querySelector('button')).not.toBeNull()
  expect(unrelated?.querySelector('button')).toBeNull()
  expect(container.querySelectorAll('#activity-list button')).toHaveLength(1)
})

test('caps beyond 5 items but keeps ALL rows in the DOM (scroll, never truncate)', () => {
  const many = Array.from({ length: 8 }, (_, i) =>
    ({ id: 'x' + i, kind: 'driver', title: 'run ' + i, status: 'done', updated: 1752000000 + i }))
  renderActivity(many)                                    // 8 items -> capped, but all 8 in the DOM
  const list = document.getElementById('activity-list') as HTMLElement
  expect(document.querySelectorAll('#activity-list .task').length).toBe(8)
  expect(list.classList.contains('capped')).toBe(true)
})

test('clicking an engineer run shows its tasks and gate verdicts', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#activity-list .task').length).toBe(4))
  const eng = [...document.querySelectorAll('#activity-list .task')]
    .find((r) => /add stats tool/.test(r.textContent || '')) as HTMLElement
  await userEvent.click(eng)
  await waitFor(() => {
    const modal = document.getElementById('modal') as HTMLElement
    return expect(modal.hidden === false && /load_run/.test(document.getElementById('modal-body')?.textContent || '')).toBeTruthy()
  })
  const body = document.getElementById('modal-body')?.textContent || ''
  expect(body).toMatch(/load_run/)
  expect(body).toMatch(/adequate/)        // gate verdict surfaced
  expect(body).toMatch(/build-failed/)    // the CLI task's status
})
