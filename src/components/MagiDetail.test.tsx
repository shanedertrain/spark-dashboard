import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { MagiDetail } from './MagiDetail'
import { installFetch } from '../__tests__/testutils'
import type { AgentRunItem } from '../api'

beforeEach(() => { installFetch() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

const run = (id: string, o: Partial<AgentRunItem> = {}): AgentRunItem =>
  ({ id, has_trace: true, steps: 1, kind: 'engineer', ...o })
const RUNS = [run('a', { title: 'task A', status: 'success', stage: 'done' }),
              run('b', { title: 'task B', status: 'failed', stage: 'gate-failed' })]

test('shows the clicked agent (code + role) and one scrollable row per run', () => {
  const { container } = render(<MagiDetail runs={RUNS} agent={{ code: 'BALTHASAR', role: 'GATE', lane: 'gate' }} />)
  expect(container.textContent).toMatch(/BALTHASAR/)
  expect(container.textContent).toMatch(/GATE/)
  const rows = container.querySelectorAll('.task')
  expect(rows.length).toBe(2)
  expect(rows[0].tagName).toBe('BUTTON')
  expect(rows[0].getAttribute('aria-label')).toMatch(/task A.*GATE/i)
  expect(container.textContent).toMatch(/task A/)
  expect(container.textContent).toMatch(/gate-failed/)     // each row surfaces its stage/status
})

test('keyboard activation shows task details; a back control returns to the list', async () => {
  const user = userEvent.setup()
  const { container } = render(<MagiDetail runs={RUNS} agent={{ code: 'MELCHIOR', role: 'BUILD', lane: 'build' }} />)
  const task = container.querySelectorAll('.magi-task-list .task')[0] as HTMLButtonElement
  task.focus()
  await user.keyboard('{Enter}')
  // The list is replaced by the selected agent lane and a back control.
  expect(container.querySelector('.magi-task-list')).toBeNull()
  await waitFor(() => expect(container.textContent).toMatch(/load_run/))
  const back = container.querySelector('.magi-back') as HTMLElement
  expect(back).not.toBeNull()
  await user.click(back)
  expect(container.querySelectorAll('.magi-task-list .task').length).toBe(2)   // returned to the list
})

test('no runs → an empty state, no rows', () => {
  const { container } = render(<MagiDetail runs={[]} agent={{ code: 'CASPER', role: 'QA', lane: 'qa' }} />)
  expect(container.querySelector('.task')).toBeNull()
  expect(container.textContent || '').toMatch(/no runs/i)
})
