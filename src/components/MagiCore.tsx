import type { CSSProperties, KeyboardEvent } from 'react'
import type { AgentRunItem, Telemetry } from '../api'

// The MAGI = a single agent with three subagents (BUILD, GATE, QA) that must all
// pass for work to ship. This replaces the old three-agent consensus model.
//
// Layout: the single AGENT at center, with three SUBAGENT panels orbiting it —
// BUILD bottom-right, GATE top-center, QA bottom-left — connected to the center
// by status bars. The center hub shows the agent's overall verdict.
//
// State derivation:
//  - idle when no coder runs;
//  - active when a run is in flight (the active subagent tracks the live phase);
//  - agreed when the latest run passed;
//  - rejected when a run failed, attributed to the responsible subagent.
const CORES: { name: 'BUILD' | 'GATE' | 'QA'; role: 'subagent'; lane: 'build' | 'gate' | 'qa';
  points: string; lx: number; ly: number }[] = [
  // BUILD — bottom-right panel
  { name: 'BUILD', role: 'subagent', lane: 'build',
    points: '523,244 766,244 766,430 463,430 463,288', lx: 620, ly: 356 },
  // GATE — top-center panel
  { name: 'GATE', role: 'subagent', lane: 'gate',
    points: '280,40 521,40 521,206 462,254 340,254 280,206', lx: 400, ly: 150 },
  // QA — bottom-left panel
  { name: 'QA', role: 'subagent', lane: 'qa',
    points: '34,244 277,244 337,288 337,430 34,430', lx: 180, ly: 356 },
]
// the center hub where the single AGENT lives — the orange "MAGI" label sits here
const HUB_X = 400
const HUB_Y = 280
const RUNNING = ['running', 'building', 'active', 'verifying-gate', 'strengthening']
const FAILURE_CORE: Record<string, number> = {
  'build-failed': 0,
  'gate-failed': 1,
  'guards-failed': 2,
  'acceptance-failed': 2,
  'qa-failed': 2,
  'shipped-misread': 2,
}
// which subagent is the live phase currently on? -1 = unknown (fall back to the deliberation loop)
function phaseCore(phase: string | null | undefined): number {
  const p = (phase || '').toLowerCase()
  if (p === 'building') return 0
  if (p === 'verifying-gate' || p === 'strengthening-tests') return 1
  if (p === 'acceptance' || p === 'independent-qa') return 2
  return -1
}

function activateFromKeyboard(event: KeyboardEvent<SVGGElement>, action: () => void) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  action()
}

// Color a connector bar by the two subagents it joins: dissent-red if EITHER
// adjacent subagent disagrees, agreed-green when BOTH agree, otherwise undefined
// so the bar keeps its hub-driven color from CSS.
function junctionStyle(a: string, b: string): CSSProperties | undefined {
  const color = a === 'dissent' || b === 'dissent' ? '#cc5a41'
    : a === 'agreed' && b === 'agreed' ? '#3fff8c'
    : undefined
  return color ? { stroke: color } : undefined
}

function getRunState(runs: AgentRunItem[], phase?: string | null) {
  const coder = runs.filter((r) => (r.kind || '') === 'engineer' || (r.kind || '') === 'driver')
  if (coder.length === 0) return { coreStates: ['idle', 'idle', 'idle'], hub: 'idle', loop: false }

  const latest = coder[0]
  const status = (latest.status || '').toLowerCase()
  // an orphaned/aborted run (crashed or killed without sealing) has no consensus outcome — the agent
  // rests idle, not a red verdict and never a perpetual deliberation.
  if (status === 'aborted') return { coreStates: ['idle', 'idle', 'idle'], hub: 'idle', loop: false }
  const stage = (latest.stage || '').toLowerCase()
  const failureCore = FAILURE_CORE[stage] ?? -1

  const rejected = (dissent = -1) => ({
    coreStates: dissent === -1
      ? ['dissent', 'dissent', 'dissent']
      : CORES.map((_, i) => (i === dissent ? 'dissent' : 'agreed')),
    hub: 'fail', loop: false,
  })

  if (status === 'failed' || status === 'partial') {
    return rejected(failureCore)
  }

  if (RUNNING.includes(status)) {
    if (failureCore >= 0) return rejected()
    const active = phaseCore(phase)
    if (active >= 0) {
      const coreStates = CORES.map((_, i) => (i === active ? 'active' : 'pending'))
      return { coreStates, hub: 'run', loop: false }
    }
    return { coreStates: ['deliberating', 'deliberating', 'deliberating'], hub: 'run', loop: true }
  }

  if ((status === 'success' || status === 'done') && (!stage || stage === 'done')) {
    return { coreStates: ['agreed', 'agreed', 'agreed'], hub: 'ok', loop: false }
  }

  return rejected()
}

export function MagiCore({ runs, phase, codeKvPct, telemetry, onCoreClick, onHubClick }: {
  runs: AgentRunItem[]; phase?: string | null; codeKvPct?: number; telemetry?: Telemetry | null
  onCoreClick?: (core: { code: 'BUILD' | 'GATE' | 'QA'; role: 'subagent'; lane: 'build' | 'gate' | 'qa' }) => void
  onHubClick?: () => void
}) {
  // The top-left readout shows live GPU telemetry (replaces the old decorative CODE/FILE placeholder).
  const gpu = telemetry?.ok === true ? telemetry : null
  const gpuTemp = gpu?.gpu_temp_c != null ? `${gpu.gpu_temp_c}°C` : '—'
  const powerW = gpu?.power_w != null ? `${gpu.power_w} W` : '—'
  const gpuUtil = gpu?.gpu_util_pct != null ? `${gpu.gpu_util_pct}%` : '—'
  const tokPerSec = telemetry?.tokens_ok === true ? telemetry.tokens_per_sec.toFixed(1) : '—'
  const gpuLabel = gpu
    ? `GPU temperature ${gpuTemp}; power ${powerW}; GPU utilization ${gpuUtil}`
    : 'GPU telemetry unavailable'
  const tokensLabel = telemetry?.tokens_ok === true
    ? `throughput ${tokPerSec} tokens per second`
    : 'throughput unavailable'
  const telemetryLabel = `${gpuLabel}; ${tokensLabel}`
  const latestCoder = runs.find((r) => (r.kind || '') === 'engineer' || (r.kind || '') === 'driver')
  const agentTokens = latestCoder?.agent_tokens
  const { coreStates, hub, loop } = getRunState(runs, phase)

  return (
    <svg className="magi" viewBox="0 0 800 470" role={onCoreClick || onHubClick ? 'group' : 'img'}
      aria-label={`MAGI — single agent with 3 subagents (BUILD, GATE, QA). ${telemetryLabel}`}
      data-magi-state={loop ? 'deliberating' : hub}>
      {/* decorative EVA-console chrome */}
      <g className="magi-deco" aria-hidden="true">
        <text className="magi-kanji" x={40} y={92}>質 問</text>
        <text className="magi-kanji" x={608} y={92}>解 決</text>
        <g className="magi-deco-lines">
          {[0, 1, 2].map((i) => <line key={`dl-${i}`} x1={40} y1={108 + i * 7} x2={250} y2={108 + i * 7} />)}
          {[0, 1, 2].map((i) => <line key={`dr-${i}`} x1={560} y1={108 + i * 7} x2={770} y2={108 + i * 7} />)}
        </g>
        <g className="magi-readout">
          <text x={40} y={150}><tspan className="magi-readout-k">GPU:</tspan>{gpuTemp}</text>
          <text x={40} y={168}><tspan className="magi-readout-k">PWR:</tspan>{powerW}</text>
          <text x={40} y={186}><tspan className="magi-readout-k">UTIL:</tspan>{gpuUtil}</text>
          <text x={40} y={204}><tspan className="magi-readout-k">TOK/S:</tspan>{tokPerSec}</text>
        </g>
        <g className="magi-info">
          <rect x={648} y={150} width={112} height={44} rx={2} />
          <text className="magi-info-t" x={704} y={181}>情 報</text>
        </g>
      </g>

      {/* Bars connecting each subagent panel to the center hub — drawn UNDER the panels
          so the blue panels overlap the bar ends and only the connector shows. Each bar
          is colored by the two endpoints: agreed-green when both agree, dissent-red when
          either disagrees; other states fall back to the hub-driven CSS color. */}
      <g className={`magi-junction ${hub}`}>
        <line x1={296} y1={268} x2={326} y2={230}
          style={junctionStyle(coreStates[1], coreStates[2])} />   {/* GATE ↔ QA */}
        <line x1={504} y1={268} x2={474} y2={230}
          style={junctionStyle(coreStates[1], coreStates[0])} />   {/* GATE ↔ BUILD */}
        <line x1={338} y1={324} x2={462} y2={324}
          style={junctionStyle(coreStates[2], coreStates[0])} />   {/* QA ↔ BUILD */}
      </g>

      {/* the three subagent panels */}
      {CORES.map((c, i) => {
        const activate = onCoreClick
          ? () => onCoreClick({ code: c.name, role: c.role, lane: c.lane })
          : undefined
        return (
          <g key={c.name} className={`core ${coreStates[i]}${activate ? ' clickable' : ''}`}
            style={{ '--i': i } as CSSProperties}
            role={activate ? 'button' : undefined} tabIndex={activate ? 0 : undefined}
            aria-label={activate ? `Open ${c.name} subagent lane` : undefined}
            onClick={activate}
            onKeyDown={activate ? (event) => activateFromKeyboard(event, activate) : undefined}>
            <polygon className="core-box" points={c.points} />
            <text className="core-name" x={c.lx} y={c.ly} textAnchor="middle">{c.name}</text>
            <text className="core-n" x={c.lx} y={c.ly + 22} textAnchor="middle">{coreStates[i].toUpperCase()}</text>
            {coreStates[i] === 'active' && codeKvPct !== undefined && (
              <text className="core-kv" x={c.lx} y={c.ly + 40} textAnchor="middle">KV {codeKvPct}%</text>
            )}
            {typeof agentTokens?.[c.name as keyof typeof agentTokens] === 'number' && (
              <text className="core-tokens" x={c.lx} y={c.ly + 58} textAnchor="middle">{agentTokens?.[c.name as keyof typeof agentTokens]} tok</text>
            )}
          </g>
        )
      })}

      {/* MAGI label in the center hub, sitting high in the fork just below the top panel */}
      <g className={`magi-hub ${hub}${onHubClick ? ' clickable' : ''}`}
        role={onHubClick ? 'button' : undefined} tabIndex={onHubClick ? 0 : undefined}
        aria-label={onHubClick ? 'Open MAGI subagent lanes' : undefined}
        onClick={onHubClick}
        onKeyDown={onHubClick ? (event) => activateFromKeyboard(event, onHubClick) : undefined}>
        <text className="magi-hub-t" x={HUB_X} y={HUB_Y + 9} textAnchor="middle">MAGI</text>
      </g>
    </svg>
  )
}
