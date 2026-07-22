import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { installFetch } from './testutils'

beforeEach(() => { installFetch(); window.history.replaceState(null, '') })
afterEach(() => { cleanup(); vi.restoreAllMocks(); document.documentElement.removeAttribute('data-theme') })

test('shell renders the header and every panel card', async () => {
  render(<App />)
  // host comes from /api/status once the first poll lands
  await waitFor(() => expect(document.getElementById('host')?.textContent).toBe('spark-node'))
  // panels present by their stable count-span ids (Digest merged into Activity; Backlog merged into Goals)
  for (const id of ['h-count', 'q-count', 'cy-count',
    'act-count', 'g-count', 'm-count', 'p-count', 'rs-count']) {
    expect(document.getElementById(id), id).not.toBeNull()
  }
  expect(document.querySelectorAll('.card').length).toBe(8)
  // the MAGI panel is the first card and now carries the merged Stack Health content (#h-count)
  const cards = [...document.querySelectorAll('.card')]
  const magiIdx = cards.findIndex((c) => c.querySelector('#fleet-strip'))
  expect(magiIdx).toBe(0)
  expect(cards[0].querySelector('#h-count')).not.toBeNull()
  expect(document.querySelector('.foot')?.textContent).toContain('refreshes every 1s')
})

test('non-MAGI panels expand into the modal (MAGI does not); content is not cut off', async () => {
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('.card').length).toBe(8))
  const cards = [...document.querySelectorAll('.card')]
  expect(cards[0].querySelector('.expand-btn')).toBeNull()          // MAGI card: no expand control
  expect(document.querySelectorAll('.card .expand-btn').length).toBeGreaterThan(0)
  // expanding Activity shows its feed full-size in the modal
  const activityCard = cards.find((c) => c.querySelector('#activity-list')) as HTMLElement
  await userEvent.click(activityCard.querySelector('.expand-btn') as HTMLButtonElement)
  await waitFor(() => expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false))
  expect(document.getElementById('modal-body')?.querySelector('.panel-expand')).not.toBeNull()
  expect(document.getElementById('modal-body')?.textContent).toMatch(/ship retry backoff/)
})

test('live clock moves from connecting to live once data lands', async () => {
  render(<App />)
  await waitFor(() => expect(document.getElementById('clock')?.textContent).toBe('live'))
  expect(document.getElementById('live')?.classList.contains('stale')).toBe(false)
})

test.each([
  ['Instructions', '.instruct-btn'],
  ['MAGI core', '.magi .core'],
])('%s workflow moves focus into the modal and restores its trigger', async (_name, selector) => {
  const user = userEvent.setup()
  render(<App />)
  await waitFor(() => expect(document.getElementById('clock')?.textContent).toBe('live'))
  const trigger = document.querySelector(selector) as HTMLElement
  trigger.focus()

  await user.keyboard('{Enter}')

  const dialog = await waitFor(() => {
    const element = document.querySelector('[role="dialog"]') as HTMLElement | null
    expect(element).not.toBeNull()
    expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false)
    return element as HTMLElement
  })
  expect(dialog.contains(document.activeElement)).toBe(true)
  await user.click(document.getElementById('modal-close') as HTMLButtonElement)
  await waitFor(() => expect((document.getElementById('modal') as HTMLElement).hidden).toBe(true))
  expect(document.activeElement).toBe(trigger)
})
