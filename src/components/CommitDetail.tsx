import type { DeployEntry } from '../api'
import { fmtWhen } from '../format'

// Modal-content for one deploy: its commit (id, subject, body, author, date) + the deploy outcome.
// Operator-authored (modal content); the Deploys panel opens the modal with <CommitDetail deploy=.. />.
export function CommitDetail({ deploy }: { deploy: DeployEntry }) {
  const c = deploy.commit
  const status = deploy.rolled_back ? 'rolled back' : deploy.healthy ? 'healthy' : 'deployed'
  const id = c?.short_id || (deploy.merge_sha || '').slice(0, 7) || '(unknown)'
  return (
    <>
      <div className="log-meta">
        {id + ' · ' + status + (deploy.detail ? ' · ' + deploy.detail : '')}
      </div>
      {c ? (
        <>
          <div className="prog-head"><b style={{ fontSize: 15 }}>{c.subject}</b></div>
          <div className="goal-when">
            {c.author_name}{c.commit_date ? ' · ' + fmtWhen(c.commit_date) : ''}
          </div>
          {c.body && <pre className="log-tests">{c.body}</pre>}
        </>
      ) : (
        <div className="log-meta">No commit details (unknown or missing sha).</div>
      )}
    </>
  )
}
