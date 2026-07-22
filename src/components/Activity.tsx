import { useLayoutEffect, useRef } from 'react'
import type { Snapshot, DigestEntry } from '../api'
import { Card, Empty } from './primitives'
import { ApproveButton } from './ApproveButton'
import { useModal } from '../hooks/useModal'
import { ActivityDetail } from './ActivityDetail'
import { phaseLine, fmtEpoch } from '../format'

// The one unified feed (run-to-completion): every kind the system runs — drivers, engineer runs,
// snippets, appliance jobs — live AND completed, newest-first, capped/scrolled. The digest overlay
// (keyed by run id) adds the review flag, per-task gate/guard, and the Approve button on a
// completed, mergeable run — so this single panel is both the live activity feed and the
// review/approve surface that used to be a separate Digest.
export function Activity({ data }: { data: Snapshot }) {
  const items = data.activity?.activity ?? []
  const digestById = new Map<string, DigestEntry>(
    (data.digest?.entries ?? []).map((e) => [e.id ?? '', e]),
  )
  const { open } = useModal()
  const listRef = useRef<HTMLDivElement>(null)
  // strict newest-first by updated desc (running work is marked, NOT reordered)
  const ordered = [...items].sort((a, b) => (b.updated || 0) - (a.updated || 0))
  const CAP = 5
  const capped = ordered.length > CAP
  // Cap to ~5 rows and scroll the rest; keep ALL rows in the DOM. Measure the 5th row for the exact
  // cut (offsets are 0 in jsdom, so maxHeight stays '' there — that is fine).
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    if (capped) {
      const rows = list.children
      const first = rows[0] as HTMLElement | undefined
      const fifth = rows[CAP - 1] as HTMLElement | undefined
      if (first && fifth) {
        const h = fifth.offsetTop + fifth.offsetHeight - first.offsetTop
        list.style.maxHeight = h > 0 ? h + 'px' : ''
      }
    } else {
      list.style.maxHeight = ''
    }
  }, [ordered.length, capped])

  // one row renderer, reused by the capped card list AND the full-size expand modal (the modal
  // container carries no id/ref/cap, so nothing is cut off and there is no duplicate id or ref).
  const rows = ordered.map((it) => {
    const live = it.status === 'running' ? phaseLine(it) : ''
    const source = it.source ?? 'activity'
    const dg = source === 'activity' ? digestById.get(it.id) : undefined
    const gates = (dg?.tasks || [])
      .map((t) => (t.gate || '') + (t.guard && t.guard !== 'n/a' ? '/' + t.guard : ''))
      .filter(Boolean).join(' · ')
    const meta = (it.updated ? fmtEpoch(it.updated) : '') + (gates ? '  ·  ' + gates : '')
    return (
      <div className="task" key={`${source}:${it.id}`}
        style={dg?.needs_review
          ? { cursor: 'pointer', borderLeft: '3px solid var(--accent)', paddingLeft: 6 }
          : { cursor: 'pointer' }}
        onClick={() => open({ title: `${it.kind} · ${it.title || 'activity'}`, status: it.status, body: <ActivityDetail it={it} /> })}>
        <span className="kind">{it.kind}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="t-desc">{it.title || '(untitled)'}</div>
          {live
            ? <div className="goal-when" style={{ color: 'var(--accent)' }}>● {live}</div>
            : meta ? <div className="goal-when">{meta}</div> : null}
        </div>
        {dg?.needs_review && <span className="badge" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>review</span>}
        <span className={'badge ' + it.status}>{it.status}</span>
        {dg?.mergeable && dg?.branch &&
          <span onClick={(e) => e.stopPropagation()}><ApproveButton branch={dg.branch} /></span>}
      </div>
    )
  })

  return (
    <Card title="Activity" countId="act-count" count={items.length ? String(items.length) : ''}
      expandable={ordered.length > 0}
      expandBody={<div className="tasks">{ordered.length === 0 ? <Empty text="No activity yet." /> : rows}</div>}>
      <div className="sub">Everything the system runs — live and complete; review &amp; approve finished work in place</div>
      <div className={'tasks' + (capped ? ' capped' : '')} id="activity-list" ref={listRef}>
        {ordered.length === 0 ? <Empty text="No activity yet." /> : rows}
      </div>
    </Card>
  )
}
