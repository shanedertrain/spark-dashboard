import { useState } from 'react'
import type { AgentRunItem } from '../api'
import { AgentLaneView, useAgentLanes } from './AgentLane'
import { Empty } from './primitives'

function SelectedLanes({ id }: { id: string }) {
  const { data, error } = useAgentLanes(id)
  return (
    <div className="magi-lanes">
      {(['build', 'gate', 'qa'] as const).map((lane) => (
        <div className="magi-lane" key={lane}>
          <AgentLaneView data={data} error={error} lane={lane} />
        </div>
      ))}
    </div>
  )
}

export function MagiLanes({ runs }: { runs: AgentRunItem[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (runs.length === 0) {
    return <Empty text="No runs." />
  }

  if (selectedId) {
    return (
      <div className="magi-lanes-view">
        <button className="magi-back" onClick={() => setSelectedId(null)}>
          Back
        </button>
        <SelectedLanes id={selectedId} />
      </div>
    )
  }

  return (
    <div className="magi-task-list">
      {runs.map((r) => (
        <button
          type="button"
          key={r.id}
          className="task"
          aria-label={`Open ${r.title || r.id} MAGI consensus lanes`}
          onClick={() => setSelectedId(r.id)}
        >
          <span className="t-id">{r.kind}</span>
          <span className="t-desc">{r.title}</span>
          <span className="goal-when">{r.stage || r.status}</span>
        </button>
      ))}
    </div>
  )
}
