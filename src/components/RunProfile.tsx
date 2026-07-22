import type { Snapshot } from '../api'
import { Card, Svc, Empty } from './primitives'

export function RunProfile({ data }: { data: Snapshot }) {
  const p = data.profile?.profile ?? {}
  const tools = p.tool_counts || {}
  const names = Object.keys(tools)

  return (
    <Card title="Tool Usage" countId="p-count" count={p.runs ? `${p.runs} runs` : ''}>
      <div className="sub">What the agents actually do — tool usage and failed steps across all runs</div>
      <div className="svc-row" id="profile-row">
        {!p.runs
          ? <Empty text="No profiled runs yet." />
          : (
              <>
                {(() => {
                  const totalCalls = names.reduce((a, k) => a + tools[k], 0)
                  return (
                    <>
                      <Svc k="Tool calls" value={String(totalCalls)} />
                      <Svc k="Failed steps" value={String(p.total_failed_steps || 0)} />
                    </>
                  )
                })()}
              </>
            )
        }
      </div>
      <div id="profile-tools">
        {p.runs && names.length > 0 && (
          <>
            {(() => {
              const max = Math.max(1, ...names.map(k => tools[k]))
              return [...names].sort((a, b) => tools[b] - tools[a]).map(k => (
                <div className="task" key={k}>
                  <span className="t-desc">{k}</span>
                  <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: Math.round(tools[k] / max * 100) + '%', background: 'var(--accent)' }} />
                  </div>
                  <span className="badge">{String(tools[k])}</span>
                </div>
              ))
            })()}
          </>
        )}
      </div>
    </Card>
  )
}