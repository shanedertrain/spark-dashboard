import type { ReactNode } from 'react'
import type { Counts } from '../api'
import { useOptionalModal } from '../hooks/useModal'

// Card shell — <section class="card"> with an uppercase <h2> title and a right-aligned count,
// then a .body. Mirrors the old markup so the CSS and any id-based selectors keep working.
// `expandable` adds a ⤢ control that opens the panel full-size in the shared modal (nothing is
// cut off there) — `expandBody` overrides what the modal shows (an id-free copy when the card body
// carries ids/refs); otherwise the card's own children are shown.
export function Card({
  title, count, countId, bodyId, expandable, expandBody, children,
}: {
  title: string; count?: ReactNode; countId?: string; bodyId?: string
  expandable?: boolean; expandBody?: ReactNode; children: ReactNode
}) {
  const { open } = useOptionalModal()
  return (
    <section className="card">
      <h2>
        <span className="h2-title">{title}</span>
        <span className="count" id={countId}>{count}</span>
        {expandable && (
          <button className="expand-btn" type="button" aria-label={`Expand ${title}`} title="Expand"
            onClick={() => open({ title, body: <div className="panel-expand">{expandBody ?? children}</div> })}>
            ⤢
          </button>
        )}
      </h2>
      <div className="body" id={bodyId}>{children}</div>
    </section>
  )
}

// A labelled stat tile (the old svc() helper). `value` may be a node so callers can drop in a
// leading .led etc.
export function Svc({ k, value }: { k: string; value: ReactNode }) {
  return (
    <div className="svc">
      <div className="k">{k}</div>
      <div className="v">{value}</div>
    </div>
  )
}

export function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>
}

// done/failed fill bar, shared by the goal detail (the old progressBar()).
export function ProgressBar({ c }: { c: Counts }) {
  const total = c.total || 1
  return (
    <div className="pbar">
      <i className="done" style={{ width: ((c.done || 0) / total) * 100 + '%' }} />
      <i className="fail" style={{ width: ((c.failed || 0) / total) * 100 + '%' }} />
    </div>
  )
}
