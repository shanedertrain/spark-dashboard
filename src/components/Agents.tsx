import { useEffect, useRef, useState } from 'react'
import type { Snapshot, AgentRunItem } from '../api'
import { Card } from './primitives'
import { useModal } from '../hooks/useModal'
import { MagiCore } from './MagiCore'
import { MagiDetail } from './MagiDetail'
import { MagiLanes } from './MagiLanes'
import { InstructButton } from './InstructButton'

export function Agents({ data }: { data: Snapshot }) {
  const models = data.fleet?.fleet ?? []
  const runs = data.agentRuns?.runs ?? []
  const { open } = useModal()

  const status = data.status
  const gateway = status?.gateway || {}
  const appliance = status?.appliance || {}
  const memory = status?.memory
  const t = data.telemetry
  const memoryPct = memory
    ? Math.min(100, Math.max(0, memory.total_gib > 0
      ? Math.round((memory.used_gib / memory.total_gib) * 100)
      : 0))
    : 0

  const activity = data.activity?.activity ?? []
  const liveCoder = activity.find(
    (a) => (a.kind === 'engineer' || a.kind === 'driver') && a.status === 'running',
  )
  // Only the engineer reports real build→gate→qa phases; a coordination driver run is a single agent,
  // so leave its phase unset — that shows the 3-way deliberation sweep instead of pinning one core.
  const runningPhase = liveCoder?.kind === 'engineer' ? (liveCoder?.detail?.phase ?? null) : null

  // Activity supplies the live override. Terminal data comes from two independent endpoint reads,
  // so the newest observation wins; staged history carries the decisive stage and wins exact ties.
  const terminalActivityRuns: AgentRunItem[] = activity
    .filter((a) => (a.kind === 'engineer' || a.kind === 'driver') && a.status !== 'running')
    .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0))
    .map((a) => ({
      id: a.id, kind: a.kind, status: a.status, title: a.title,
      stage: a.detail?.stage ?? null, updated: a.updated, has_trace: false, steps: 0,
      agent_tokens: a.detail?.agent_tokens ?? null,
    }))
  const terminalActivityIds = new Set(terminalActivityRuns.map((run) => run.id))
  const terminalRuns = runs
    .filter((run) => run.kind === 'engineer' || run.kind === 'driver')
    .filter((run) => run.status !== 'running' || !terminalActivityIds.has(run.id))
    .sort((a, b) => (b.updated ?? b.created ?? 0) - (a.updated ?? a.created ?? 0))
  const terminalCandidates = [
    ...terminalRuns.map((run) => ({
      run, staged: true, when: run.updated ?? run.created ?? 0,
    })),
    ...terminalActivityRuns.map((run) => ({
      run, staged: false, when: run.updated ?? run.created ?? 0,
    })),
  ]
    .sort((a, b) => b.when - a.when || Number(b.staged) - Number(a.staged))
    .map(({ run }) => run)
  const magiRuns: AgentRunItem[] = liveCoder
    ? [{
      id: liveCoder.id, kind: liveCoder.kind, status: liveCoder.status, title: liveCoder.title,
      stage: liveCoder.detail?.stage ?? null,
      has_trace: false, steps: 0,
      agent_tokens: liveCoder.detail?.agent_tokens ?? null,
    }]
    : terminalCandidates

  const [fullscreen, setFullscreen] = useState(false)
  const fullscreenTrigger = useRef<HTMLButtonElement>(null)
  const fullscreenClose = useRef<HTMLButtonElement>(null)
  const codeKvPct = models.find(m => m.name === 'code')?.kv_pct

  useEffect(() => {
    if (!fullscreen) return
    const trigger = fullscreenTrigger.current
    fullscreenClose.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setFullscreen(false)
      } else if (event.key === 'Tab') {
        event.preventDefault()
        fullscreenClose.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      trigger?.focus()
    }
  }, [fullscreen])

  return (
    <Card title="MAGI" countId="h-count">
      <button ref={fullscreenTrigger} className="magi-fullscreen-btn" id="magi-fullscreen-btn"
        type="button" title="Full screen" aria-label="View MAGI full screen"
        onClick={() => setFullscreen(true)}>⛶</button>
      <div className="magi-top">
        {/* the fleet chips at the bottom already list the models — the core stands alone here */}
        <MagiCore runs={magiRuns} phase={runningPhase} codeKvPct={codeKvPct} telemetry={t}
          onCoreClick={(a) => open({ title: `${a.code} · ${a.role}`, body: <MagiDetail runs={runs} agent={a} /> })}
          onHubClick={() => open({ title: 'MAGI · CONSENSUS', body: <MagiLanes runs={runs} /> })} />
      </div>

      <div className="magi-instruct">
        <InstructButton />
      </div>

      {memory && (
        <div>
          <div className="gauge-head">
            <div className="sub">Unified memory</div>
            <div className="n" id="mem-n">{`${memory.used_gib.toFixed(1)} / ${memory.total_gib.toFixed(1)} GiB · ${memoryPct}%`}</div>
          </div>
          <div className="gauge">
            <span id="mem-bar" style={{ width: memoryPct + '%' }} />
          </div>
          <div className="gw-free">Gateway {(gateway.free_gib ?? 0).toFixed(1)} GiB free</div>
        </div>
      )}

      {/* the small indicators — the model fleet plus the gateway/appliance services — stay at the bottom */}
      <div id="fleet-strip">
        {models.map((m) => (
          <div key={m.name} className={'model ' + (m.up ? 'up' : 'down')}>
            {m.name}
          </div>
        ))}
        <div id="services" className={'model svc-chip ' + (gateway.up ? 'up' : 'down')}>Gateway</div>
        <div className={'model svc-chip ' + (appliance.up ? 'up' : 'down')}>Appliance</div>
      </div>

      {fullscreen && (
        <div className="magi-fullscreen" id="magi-fullscreen" role="dialog" aria-modal="true"
          aria-label="MAGI full screen">
          <button ref={fullscreenClose} className="magi-fullscreen-close"
            id="magi-fullscreen-close" type="button"
            aria-label="Close full screen" onClick={() => setFullscreen(false)}>✕</button>
          <MagiCore runs={magiRuns} phase={runningPhase} codeKvPct={codeKvPct} telemetry={t} />
        </div>
      )}
    </Card>
  )
}
