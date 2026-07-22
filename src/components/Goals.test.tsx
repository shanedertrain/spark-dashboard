import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { installFetch } from '../__tests__/testutils'

// Behavior gate for the Goals panel — ported from the old jsdom oracle: the list renders every goal
// (newest-first, active marked "live"), and clicking one opens the detail modal with its tasks.

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('goals list renders every goal, newest first, active marked', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#goals-list .task').length).toBe(2))
  const rows = document.querySelectorAll('#goals-list .task')
  expect(rows[0].textContent).toMatch(/Beta goal/)     // newest first (GOALS is [g2, g1])
  expect(rows[0].textContent).toMatch(/live/)           // active badge
  expect(rows[1].textContent).toMatch(/Alpha goal/)
})

test('clicking a goal opens the detail modal with its tasks', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#goals-list .task').length).toBe(2))
  expect((document.getElementById('modal') as HTMLElement).hidden).toBe(true)
  await userEvent.click(document.querySelector('#goals-list .task') as HTMLElement)
  await waitFor(() => {
    const body = document.getElementById('modal-body')?.textContent || ''
    return expect((document.getElementById('modal') as HTMLElement).hidden === false
      && /first/.test(body) && /second/.test(body)).toBeTruthy()
  })
})

// Backlog is now merged into the Goals panel — same behavior, one card.
test('the merged panel shows what it will build next (with rationale) and the backlog items', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#backlog-list .task').length).toBeGreaterThan(0))
  expect(document.getElementById('backlog-next')?.textContent).toMatch(/next: Add retry backoff helper/)
  expect(document.getElementById('backlog-next')?.textContent).toMatch(/advances the reliability goal/)  // the WHY
  expect(document.querySelectorAll('#backlog-list .task').length).toBe(3)
})

test('expanding Goals shows it full-size WITHOUT duplicating the list ids', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#goals-list .task').length).toBe(2))
  const goalsCard = [...document.querySelectorAll('.card')].find((c) => c.querySelector('#goals-list')) as HTMLElement
  await userEvent.click(goalsCard.querySelector('.expand-btn') as HTMLButtonElement)
  await waitFor(() => expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false))
  // the expand body must be id-free -> still exactly one #goals-list and one #backlog-list in the document
  expect(document.querySelectorAll('#goals-list').length).toBe(1)
  expect(document.querySelectorAll('#backlog-list').length).toBe(1)
  // but the modal still shows the goals + backlog content full-size
  const body = document.getElementById('modal-body')?.textContent || ''
  expect(body).toMatch(/Beta goal/)
  expect(body).toMatch(/Add retry backoff helper/)
})
