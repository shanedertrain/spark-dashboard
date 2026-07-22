import type { KeyboardEvent, ReactNode } from 'react'

export interface ModalContent { title: string; status?: string; body: ReactNode }

type FocusTarget = Element & { focus: () => void; tabIndex: number }

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]',
].join(',')

function containTabFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return
  const dialog = event.currentTarget
  const targets = [...dialog.querySelectorAll<FocusTarget>(FOCUSABLE)]
    .filter((target) => target.tabIndex >= 0 && !target.closest('[aria-hidden="true"]'))
  if (targets.length === 0) {
    event.preventDefault()
    dialog.focus()
    return
  }
  const first = targets[0]
  const last = targets[targets.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || !dialog.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

// The shared modal shell. Always renders #modal (hidden when closed) so tests can assert on
// `#modal`.hidden, matching the old inline markup. Backdrop click closes; the ✕ closes.
export function Modal({ content, onClose }: { content: ModalContent | null; onClose: () => void }) {
  return (
    <div className="modal" id="modal" hidden={!content}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="modal-title"
        tabIndex={-1} onKeyDown={containTabFocus}>
        <div className="modal-head">
          <b id="modal-title">{content?.title}</b>
          <span className="m-status" id="modal-status">{content?.status}</span>
          <button type="button" className="modal-close" id="modal-close" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" id="modal-body">{content?.body}</div>
      </div>
    </div>
  )
}
