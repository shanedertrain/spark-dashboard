import type { Snapshot } from '../api'
import { Card, Empty } from './primitives'

export function ExceptionQueue({ data }: { data: Snapshot }) {
  const items = data.queue?.queued ?? []
  const count = items.length ? String(items.length) : 'clear'

  // Build the queue rows once, reused by both the card body (with id) and the expand modal (id-free).
  const queueRows = items.length === 0 ? (
    <Empty text="Nothing queued — all clear." />
  ) : (
    items.map((q, i) => {
      const why =
        (q.reasons && q.reasons.length ? q.reasons.join('; ') : q.detail) || ''
      return (
        <div
          className="task"
          key={i}
          style={{ borderLeft: '3px solid var(--accent)', paddingLeft: 6 }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="t-desc">{q.branch || '(unknown branch)'}</div>
            {why && <div className="goal-when">{why}</div>}
          </div>
        </div>
      )
    })
  )

  // Id-free expand body: same rows, no id attributes, just className="tasks" container.
  const expandBody = (
    <div className="tasks">
      {queueRows}
    </div>
  )

  return (
    <Card title="Exception queue" countId="q-count" count={count} expandable={items.length > 0}
      expandBody={expandBody}>
      <div className="sub">Branches auto-integration could NOT merge — the only things needing your review</div>
      <div className="tasks" id="queue-list">
        {queueRows}
      </div>
    </Card>
  )
}