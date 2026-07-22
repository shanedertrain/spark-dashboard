import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { installFetch } from '../__tests__/testutils'

// Behavior gate for the Exception queue panel — ported from the old jsdom oracle. Contract:
// data.queue.queued[] ({ branch, title, reasons[], detail }).

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('exception queue lists branches that could not auto-merge, with the reason', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#queue-list .task').length).toBeGreaterThan(0))
  const rows = document.querySelectorAll('#queue-list .task')
  expect(rows.length).toBe(2)
  expect(rows[0].textContent).toMatch(/si\/flaky/)
  expect(rows[0].textContent).toMatch(/re-verification failed/)   // the reason is shown
  expect(document.getElementById('q-count')?.textContent).toMatch(/2/)
})

test('expanding the Exception queue does not duplicate the list id', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('#queue-list .task').length).toBe(2))
  const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('#queue-list')) as HTMLElement
  await userEvent.click(card.querySelector('.expand-btn') as HTMLButtonElement)
  await waitFor(() => expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false))
  expect(document.querySelectorAll('#queue-list').length).toBe(1)          // id-free expand body
  expect(document.getElementById('modal-body')?.textContent).toMatch(/si\/flaky/)
})
