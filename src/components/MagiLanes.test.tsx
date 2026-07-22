import { render, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { MagiLanes } from './MagiLanes'
import { installFetch, type FetchStub } from '../__tests__/testutils'
import type { AgentRunItem } from '../api'

let fetchStub: FetchStub
beforeEach(() => { fetchStub = installFetch() })          // serves /api/agent-lanes -> AGENT_LANES
afterEach(() => { cleanup(); vi.restoreAllMocks() })

const run = (id: string, o: Partial<AgentRunItem> = {}): AgentRunItem =>
  ({ id, has_trace: true, steps: 1, kind: 'engineer', ...o })
const RUNS = [run('a', { title: 'task A', status: 'success', stage: 'done' }),
              run('b', { title: 'task B', status: 'failed', stage: 'gate-failed' })]

test('shows a scrollable list of tasks', () => {
  const { container } = render(<MagiLanes runs={RUNS} />)
  const tasks = container.querySelectorAll('.magi-task-list .task')
  expect(tasks.length).toBe(2)
  expect(tasks[0].tagName).toBe('BUTTON')
  expect(tasks[0].getAttribute('aria-label')).toMatch(/task A.*MAGI/i)
  expect(container.textContent).toMatch(/task A/)
})

test('Space on a task shows all THREE agent lanes side by side (aggregated view)', async () => {
  const user = userEvent.setup()
  const { container } = render(<MagiLanes runs={RUNS} />)
  const task = container.querySelectorAll('.magi-task-list .task')[0] as HTMLButtonElement
  task.focus()
  await user.keyboard('[Space]')
  await waitFor(() => expect(container.querySelectorAll('.magi-lane').length).toBe(3))
  // each agent's input is present at once: BUILD diff, GATE verdict, QA adversarial test
  await waitFor(() => expect(container.textContent).toMatch(/load_run/))     // build lane diff
  expect(container.textContent).toMatch(/adequate/)                          // gate lane verdict
  expect(container.textContent).toMatch(/test_adversarial/)                  // qa lane test
  expect(container.querySelector('.magi-back')).not.toBeNull()
  expect(container.querySelector('.magi-task-list')).toBeNull()             // list replaced by lanes
  expect(fetchStub.requests.filter((url) => url.startsWith('/api/agent-lanes'))).toHaveLength(1)
})

test('back returns to the task list', async () => {
  const { container } = render(<MagiLanes runs={RUNS} />)
  await userEvent.click(container.querySelectorAll('.magi-task-list .task')[0] as HTMLElement)
  await waitFor(() => expect(container.querySelector('.magi-back')).not.toBeNull())
  await userEvent.click(container.querySelector('.magi-back') as HTMLElement)
  expect(container.querySelectorAll('.magi-task-list .task').length).toBe(2)
})

test('no runs → an empty state', () => {
  const { container } = render(<MagiLanes runs={[]} />)
  expect(container.textContent || '').toMatch(/no runs/i)
})
