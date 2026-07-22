import { useState } from 'react'
import type { AgentRunItem } from '../api'
import { AgentLane } from './AgentLane'
import { Empty } from './primitives'

export function MagiDetail({ runs, agent }: {
  runs: AgentRunItem[]; agent: { code: string; role: string; lane: 'build' | 'gate' | 'qa' }
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (selectedId) {
    return (
      <>
        <button className="magi-back" onClick={() => setSelectedId(null)}>
          Back
        </button>
        <AgentLane id={selectedId} lane={agent.lane} />
      </>
    )
  }

  return (
    <>
      <div className="magi-detail-head">
        <span>{agent.code}</span>
        <span>{agent.role}</span>
      </div>
      {runs.length === 0 ? (
        <Empty text="No runs." />
      ) : (
        <div className="magi-task-list">
          {runs.map((r) => (
            <button
              type="button"
              key={r.id}
              className="task"
              aria-label={`Open ${r.title || r.id} ${agent.role} lane`}
              onClick={() => setSelectedId(r.id)}
            >
              <span className="t-id">{r.kind}</span>
              <span className="t-desc">{r.title}</span>
              <span className="goal-when">{r.stage || r.status}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
