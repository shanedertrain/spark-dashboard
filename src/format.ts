import type { ActivityItem, GoalSummary } from './api'

// "2026-07-15T09:00:00" -> "2026-07-15 09:00". Ported from the old fmtWhen().
export function fmtWhen(s?: string | null): string {
  return s ? String(s).slice(0, 16).replace('T', ' ') : ''
}

// epoch seconds -> "YYYY-MM-DD HH:MM". Ported from fmtEpoch().
export function fmtEpoch(sec?: number): string {
  return sec ? fmtWhen(new Date(sec * 1000).toISOString()) : ''
}

// The badge/status class for a goal row (active | done | failed | partial). Ported from goalStatus().
export function goalStatus(g: GoalSummary): string {
  const c = g.counts || {}
  if (g.active) return 'active'
  if (c.total && c.done === c.total) return 'done'
  if (c.failed) return 'failed'
  return 'partial'
}

// Human-readable live phase line for a running run, from its heartbeat detail. Ported from phaseLine().
export function phaseLine(it: ActivityItem): string {
  const d = it.detail || {}
  if (!d.phase) return ''
  const where = d.task_index && d.task_total ? `task ${d.task_index}/${d.task_total} · ` : ''
  const title = d.task_title ? `: ${d.task_title}` : ''
  const labels: Record<string, string> = {
    planning: 'planning tasks…',
    planned: `planned ${d.task_total} task(s)`,
    building: 'building' + title,
    'verifying-gate': 'verifying gate' + title,
  }
  const label = labels[d.phase] || (d.phase.startsWith('task-') ? d.phase.slice(5) + title : d.phase)
  return where + label
}
