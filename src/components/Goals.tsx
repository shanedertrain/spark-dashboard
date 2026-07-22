import type { Snapshot } from '../api'
import { Card, Empty } from './primitives'
import { useModal } from '../hooks/useModal'
import { GoalDetail } from './GoalDetail'
import { goalStatus, fmtWhen } from '../format'

// Goals + Backlog, merged: the goals the system has been tasked with (tap to review), and directly
// below, what it chose to build next from those goals — one panel, since the backlog is just the
// near-term execution of the goals.
export function Goals({ data }: { data: Snapshot }) {
  const goals = data.goals?.goals ?? []
  const b = data.backlog
  const items = b?.items ?? []
  const nxt = b?.next
  const open = (b?.counts?.open ?? b?.counts?.pending) || 0
  const { open: openModal } = useModal()
  const count = goals.length ? `${goals.length} goal${goals.length > 1 ? 's' : ''}` : ''

  // Build the goal rows once, reused by both the card body (with ids) and the expand modal (id-free).
  const goalRows = goals.length === 0 ? (
    <Empty text="No goals yet." />
  ) : (
    goals.map((g) => {
      const c = g.counts || { done: 0, total: 0 }
      const st = goalStatus(g)
      return (
        <div
          className="task"
          key={g.id}
          style={{ cursor: 'pointer' }}
          onClick={() =>
            openModal({
              title: (g.goal || 'Goal') + ' · detail',
              body: <GoalDetail id={g.id} />,
            })
          }
        >
          <span className="t-id">{c.done || 0}/{c.total || 0}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="t-desc">{g.goal || '(untitled goal)'}</div>
            {g.created && <div className="goal-when">{fmtWhen(g.created)}</div>}
          </div>
          <span className={'badge ' + st}>{st === 'active' ? 'live' : st}</span>
        </div>
      )
    })
  )

  const backlogNext = nxt ? (
    <div className="task" style={{ borderLeft: '3px solid var(--accent)', paddingLeft: 6, display: 'block' }}>
      <div className="t-desc">{'▶ next: ' + (nxt.title || '')}</div>
      {nxt.rationale && <div className="goal-when">{nxt.rationale}</div>}
    </div>
  ) : null

  const backlogRows = items.length === 0 ? (
    <Empty text="No backlog yet — seed goals to start." />
  ) : (
    items.map((it) => (
      <div className="task" key={it.id}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="t-desc">{it.title || '(untitled)'}</div>
          <div className="goal-when">{'P' + (it.priority != null ? it.priority : '?') + ' · ' + (it.source || '')}</div>
        </div>
        <span className={'badge ' + it.status}>{it.status}</span>
      </div>
    ))
  )

  // Id-free expand body: same rows, no id attributes, just className="tasks" containers.
  const expandBody = (
    <div className="tasks">
      {goalRows}
      <div className="sub" style={{ marginTop: 12 }}>{'Backlog — next up' + (open ? ` · ${open} open` : '')}</div>
      {backlogNext}
      {backlogRows}
    </div>
  )

  return (
    <Card title="Goals" countId="g-count" count={count} expandable={goals.length > 0 || items.length > 0}
      expandBody={expandBody}>
      <div className="sub">Every goal the system has been tasked with — and what it will build next</div>
      <div className="tasks" id="goals-list">
        {goalRows}
      </div>

      <div className="sub" style={{ marginTop: 12 }}>{'Backlog — next up' + (open ? ` · ${open} open` : '')}</div>
      <div id="backlog-next">
        {backlogNext}
      </div>
      <div className="tasks" id="backlog-list">
        {backlogRows}
      </div>
    </Card>
  )
}
