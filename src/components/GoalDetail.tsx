import { useEffect, useState } from 'react'
import { fetchGoalDetail, type GoalDetail as GD } from '../api'
import { ProgressBar } from './primitives'

// Async modal-content for a goal: self-fetches /api/goal?id= and renders progress + tasks. Ported
// from the old openGoalDetail()/renderGoalDetail(). Operator-authored (async fetch/loading/error
// infra); the Goals list component just opens the modal with <GoalDetail id={id} />.
export function GoalDetail({ id }: { id: string }) {
  const [d, setD] = useState<GD | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    fetchGoalDetail(id).then((r) => { if (live) setD(r) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [id])

  if (err) return <div className="log-meta">Failed to load goal.</div>
  if (!d) return <div className="log-meta">loading…</div>
  if (d.found === false) return <div className="log-meta">Goal not found.</div>

  const c = d.counts || {}
  const bits: string[] = []
  if (c.failed) bits.push(`${c.failed} failed`)
  if (c.pending) bits.push(`${c.pending} pending`)
  const tasks = d.tasks || []
  return (
    <>
      <div className="prog-head">
        <b>{(c.done || 0)}/{(c.total || 0)}</b>
        <span>{c.total ? ['done', ...bits].join(' · ') : ''}</span>
      </div>
      <ProgressBar c={c} />
      <div className="sub">Tasks</div>
      <div className="tasks">
        {tasks.length === 0 ? <div className="empty">No tasks.</div> : tasks.map((t) => (
          <div className="task" key={t.id}>
            <span className="t-id">#{t.id}</span>
            <span className="t-desc">{t.desc}</span>
            <span className={'badge ' + t.status}>{t.status}</span>
          </div>
        ))}
      </div>
    </>
  )
}
