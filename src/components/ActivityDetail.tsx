import type { ActivityItem } from '../api'
import { phaseLine } from '../format'
import { fmtEpoch } from '../format'

// Modal-content for an activity run. Ported from the old renderActivityDetail(): a meta line, a
// live phase line for running work, and kind-specific detail (engineer tasks + gate verdicts,
// snippet files, else a key/value dump). Operator-authored (modal content); the Activity list
// component opens the modal with <ActivityDetail it={it} />.
export function ActivityDetail({ it }: { it: ActivityItem }) {
  const d = it.detail || {}
  const live = it.status === 'running' ? phaseLine(it) : ''
  return (
    <>
      <div className="log-meta">
        {`${it.kind} · ${it.status}` + (it.updated ? ' · ' + fmtEpoch(it.updated) : '')}
      </div>
      {live && <div className="sub" style={{ color: 'var(--accent)' }}>● {live}</div>}
      {it.kind === 'engineer' && Array.isArray(d.tasks) ? (
        <>
          <div className="sub">Tasks</div>
          <div className="tasks">
            {d.tasks.map((t, i) => (
              <div className="task" key={i}>
                <span className="t-desc">{t.title || ''}</span>
                {t.gate && <span className="kind">gate:{t.gate}</span>}
                <span className={'badge ' + t.status}>{t.status}</span>
              </div>
            ))}
          </div>
        </>
      ) : it.kind === 'snippet' && Array.isArray(d.files) ? (
        <>
          <div className="sub">Produced files</div>
          {d.files.map((f, i) => <div className="log-meta" key={i}>{f}</div>)}
        </>
      ) : (
        (() => {
          const keys = Object.keys(d).filter((k) => k !== 'phase' && k !== 'task_index'
            && k !== 'task_total' && k !== 'task_title')
          if (!keys.length) return <div className="log-meta">(no detail)</div>
          return keys.map((k) => {
            const v = typeof d[k] === 'object' ? JSON.stringify(d[k]) : String(d[k])
            return <div className="log-meta" key={k}>{`${k}: ${v}`}</div>
          })
        })()
      )}
    </>
  )
}
