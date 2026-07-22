import type { Snapshot } from '../api'
import { Card, Empty } from './primitives'
import { useModal } from '../hooks/useModal'
import { CommitDetail } from './CommitDetail'
import { fmtWhen } from '../format'

export function Deploys({ data }: { data: Snapshot }) {
  const d = data.canary
  const deploys = d?.deploys ?? []
  const last = d?.last
  const count = !last ? '' : (last.healthy ? '✓ healthy' : last.rolled_back ? '⚠ rolled back' : '')
  const { open } = useModal()

  // Build the deploy rows once, reused by both the card body (with id) and the expand modal (id-free).
  const deployRows = deploys.length === 0 ? (
    <Empty text="No deploys yet." />
  ) : (
    deploys.map((dep, i) => {
      const id = dep.commit?.short_id || (dep.merge_sha || '').slice(0, 7) || '(unknown)'
      const bad = !!dep.rolled_back || dep.healthy === false
      const statusLabel = dep.rolled_back ? 'rolled back' : dep.healthy ? 'healthy' : 'deployed'
      const when = dep.deployed_at || dep.commit?.commit_date
      return (
        <div className="task" key={i} style={{ cursor: 'pointer' }}
          onClick={() => open({ title: 'Deploy · ' + id, status: statusLabel, body: <CommitDetail deploy={dep} /> })}>
          <span className="t-id">{id}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="t-desc">{dep.commit?.subject || '(no commit details)'}</div>
            <div className="goal-when" style={bad ? { color: 'var(--accent)' } : undefined}>
              {statusLabel}{dep.detail ? ' · ' + dep.detail : ''}{when ? ' · ' + fmtWhen(when) : ''}
            </div>
          </div>
        </div>
      )
    })
  )

  // Id-free expand body: same rows, no id attributes, just className="tasks" container.
  const expandBody = (
    <div className="tasks">
      {deployRows}
    </div>
  )

  return (
    <Card title="Deploys" countId="cy-count" count={count} expandable={deploys.length > 0}
      expandBody={expandBody}>
      <div className="sub">Post-deploy canary + auto-rollback — is the running system healthy after each ship</div>
      <div className="tasks" id="canary-list">
        {deployRows}
      </div>
    </Card>
  )
}