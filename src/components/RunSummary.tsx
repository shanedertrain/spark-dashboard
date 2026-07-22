import type { Snapshot } from '../api'
import { Card, Svc, Empty } from './primitives'

export function RunSummary({ data }: { data: Snapshot }) {
  const s = data.metrics?.summary
  const slowest = data.metrics?.slowest ?? []

  if (!s || !Object.keys(s.success_rate_by_kind ?? {}).length) {
    return (
      <Card title="Run summary">
        <div className="svc-row" id="run-summary">
          <Empty text="No runs yet." />
        </div>
      </Card>
    )
  }

  const kinds = Object.keys(s.success_rate_by_kind ?? {})
  const pr = s.wall_time_percentiles ?? {}

  return (
    <Card title="Run summary" countId="rs-count" count={`${kinds.length} kinds`}>
      <div className="svc-row" id="run-summary">
        {kinds.map(kind => (
          <Svc key={kind} k={kind} value={`${Math.round((s.success_rate_by_kind?.[kind] ?? 0) * 100)}%`} />
        ))}
        <Svc k="p50" value={`${pr['50'] ?? 0}s`} />
        <Svc k="p90" value={`${pr['90'] ?? 0}s`} />
        <Svc k="p99" value={`${pr['99'] ?? 0}s`} />
        <Svc k="Throughput" value={`${s.throughput_per_hour_24h ?? 0}/h`} />
        {slowest.map((run: { kind: string; duration_s: number }) => (
          <Svc key={run.kind} k={`slow:${run.kind}`} value={`${run.duration_s}s`} />
        ))}
      </div>
    </Card>
  )
}