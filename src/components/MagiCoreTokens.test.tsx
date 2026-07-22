import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { MagiCore } from './MagiCore'
import type { AgentRunItem } from '../api'

afterEach(cleanup)
const run = (o: Partial<AgentRunItem>): AgentRunItem => ({ id: 'x', has_trace: true, steps: 1, kind: 'engineer', ...o })
// cores render in fixed order: [0]=MELCHIOR·BUILD, [1]=BALTHASAR·GATE, [2]=CASPER·QA
const cores = (c: HTMLElement) => [...c.querySelectorAll('.core')]

test('each core shows its OWN token count (BUILD/GATE/QA), KV line still renders', () => {
  const { container } = render(
    <MagiCore
      runs={[run({ status: 'running', agent_tokens: { BUILD: 1200, GATE: 340, QA: 88 } })]}
      phase="building"
      codeKvPct={42}
    />,
  )
  // three distinct per-core token lines
  const tok = [...container.querySelectorAll('.core-tokens')]
  expect(tok.length).toBe(3)
  // per-core mapping: MELCHIOR=BUILD, BALTHASAR=GATE, CASPER=QA
  const [melchior, balthasar, casper] = cores(container)
  expect(melchior.textContent).toMatch('1200')
  expect(balthasar.textContent).toMatch('340')
  expect(casper.textContent).toMatch('88')
  // the KV% line inside the shape is preserved
  expect(container.textContent || '').toMatch('KV 42%')
})

test('a run with no agent_tokens renders no token lines and does not crash', () => {
  const { container } = render(<MagiCore runs={[run({ status: 'running' })]} phase={null} codeKvPct={42} />)
  expect(container.querySelectorAll('.core-tokens').length).toBe(0)
  expect(container.querySelectorAll('.core').length).toBe(3)
})
