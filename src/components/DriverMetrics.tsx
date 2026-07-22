import type { Snapshot } from '../api'
import { Card, Svc, Empty } from './primitives'

export function DriverMetrics({ data }: { data: Snapshot }) {
  const m = data.metrics?.metrics ?? {}
  const count = Number.isFinite(m.count) && (m.count ?? 0) > 0 ? Math.round(m.count ?? 0) : 0

  if (!count) {
    return (
      <Card title="Run metrics" countId="m-count">
        <div className="svc-row" id="metrics-row">
          <Empty text="No runs yet." />
        </div>
      </Card>
    )
  }

  const rate = Math.min(1, Math.max(0, m.success_rate ?? 0))
  const successes = Math.min(count, Math.max(0, Math.round(m.successes ?? 0)))

  return (
    <Card title="Run metrics" countId="m-count" count={`${count} runs`}>
      <div className="svc-row" id="metrics-row">
        <Svc k="Success" value={`${Math.round(rate * 100)}% (${successes}/${count})`} />
        <Svc k="Mean wall" value={`${(m.mean_wall_s || 0).toFixed(1)}s`} />
        <Svc k="Mean tokens" value={`${Math.round(m.mean_completion_tokens || 0)}`} />
        <Svc k="Mean steps" value={`${(m.mean_steps || 0).toFixed(1)}`} />
      </div>
    </Card>
  )
}
