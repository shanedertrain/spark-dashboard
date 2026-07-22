import { useState, type MouseEvent } from 'react'
import { approve } from '../api'

// The digest's "Approve & deploy" button. Human-triggered merge+deploy of a mergeable branch:
// confirm -> re-verify+merge+deploy (server side) -> reflect the result in the label. Ported from
// the old approveBranch(). Operator-authored (async state machine); Digest renders one per
// mergeable entry.
export function ApproveButton({ branch }: { branch: string }) {
  const [label, setLabel] = useState('Approve & deploy')
  const [disabled, setDisabled] = useState(false)
  const [title, setTitle] = useState(
    'Re-run the full suite, then merge ' + branch + ' to master and deploy')

  async function onClick(e: MouseEvent) {
    e.stopPropagation()
    if (!window.confirm("Merge and deploy '" + branch + "'?\nThis re-runs the full test suite in "
      + 'isolation, then fast-forwards master and deploys.')) return
    setDisabled(true)
    setLabel('merging…')
    try {
      const r = await approve(branch)
      if (r.ok) {
        setLabel('✓ deployed')
      } else {
        setLabel('✗ ' + (r.detail || 'failed'))
        setDisabled(false)
        setTitle(r.detail || 'failed')
      }
    } catch {
      setLabel('✗ error')
      setDisabled(false)
    }
  }

  return (
    <button className="icon-btn" disabled={disabled} title={title} onClick={onClick}
      style={{ fontSize: 11, padding: '2px 8px', whiteSpace: 'nowrap', cursor: 'pointer' }}>
      {label}
    </button>
  )
}
