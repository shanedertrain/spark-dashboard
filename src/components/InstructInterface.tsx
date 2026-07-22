import { useEffect, useRef, useState } from 'react'
import { instruct, pollInstruct, fetchCapabilities, type InstructStatus } from '../api'

const POLL_INTERVAL_MS = 1200
const INSTRUCT_TIMEOUT_MS = 10 * 60 * 1000

function pollDelay(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal.removeEventListener('abort', abort)
      resolve()
    }
    const timer = window.setTimeout(finish, POLL_INTERVAL_MS)
    const abort = () => {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}

// The coding-agent command panel (modal body): type a task, optionally scope it to selected
// capabilities, and route it to the gateway (POST /api/instruct). The plan + result render below.
export function InstructInterface() {
  const [caps, setCaps] = useState<string[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<InstructStatus | null>(null)
  const mounted = useRef(true)
  const busy = useRef(false)
  const runController = useRef<AbortController | null>(null)

  useEffect(() => {
    mounted.current = true
    const controller = new AbortController()
    fetchCapabilities(controller.signal)
      .then((c) => { if (!controller.signal.aborted) setCaps(c.capabilities) })
      .catch(() => { if (!controller.signal.aborted) setCaps([]) })
    return () => {
      mounted.current = false
      controller.abort()
      runController.current?.abort()
    }
  }, [])

  const toggle = (c: string) => setSelected((prev) => {
    const next = new Set(prev)
    if (next.has(c)) next.delete(c); else next.add(c)
    return next
  })

  const run = async () => {
    if (!prompt.trim() || busy.current) return
    busy.current = true
    setLoading(true)
    setResult(null)
    const sel = [...selected]
    const text = sel.length ? `[${sel.join(', ')}] ${prompt}` : prompt
    const controller = new AbortController()
    runController.current = controller
    let timedOut = false
    const deadline = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, INSTRUCT_TIMEOUT_MS)

    try {
      const submission = await instruct(text, controller.signal)
      if (!mounted.current || controller.signal.aborted) return
      if (submission.status === 'error' || !submission.job_id) {
        setResult({ status: 'error', error: submission.error || 'submit failed' })
        return
      }

      let status: InstructStatus = {
        status: 'queued', job_id: submission.job_id, result: null,
      }
      while (!controller.signal.aborted) {
        status = await pollInstruct(submission.job_id, controller.signal)
        if (!mounted.current || controller.signal.aborted) return
        setResult(status)
        if (status.status === 'done' || status.status === 'error') return
        await pollDelay(controller.signal)
      }
    } catch (error) {
      if (mounted.current && timedOut) {
        setResult({ status: 'error', error: 'Instruction timed out' })
      } else if (mounted.current && !controller.signal.aborted) {
        setResult({
          status: 'error',
          error: error instanceof Error ? error.message : String(error),
        })
      }
    } finally {
      window.clearTimeout(deadline)
      if (runController.current === controller) runController.current = null
      busy.current = false
      if (mounted.current) setLoading(false)
    }
  }

  const resultError = result?.error
    || (result?.status === 'error' ? result.result?.error || 'Instruction failed' : undefined)

  return (
    <div className="instruct">
      {caps.length > 0 && (
        <div className="instruct-caps">
          <div className="log-meta">Capabilities</div>
          <div className="instruct-chips">
            {caps.map((c) => (
              <button key={c} type="button"
                className={'instruct-chip' + (selected.has(c) ? ' on' : '')}
                aria-pressed={selected.has(c)}
                onClick={() => toggle(c)}>{c}</button>
            ))}
          </div>
        </div>
      )}

      <textarea id="instruct-prompt" className="instruct-prompt" value={prompt} rows={4}
        aria-label="Task prompt"
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe a task for the system…" />

      <button className="instruct-run" onClick={run} disabled={loading || !prompt.trim()}>
        {loading ? 'Routing…' : 'Route'}
      </button>

      <div id="instruct-output" className="instruct-output" aria-live="polite" aria-atomic="true"
        aria-busy={loading}>
        {result && (
          resultError ? (
            <div className="log-meta instruct-err">Error: {resultError}</div>
          ) : result.status === 'done' ? (
            <>
              {result.result?.final !== undefined && (
                <pre className="log-tests">{typeof result.result.final === 'string' ? result.result.final : JSON.stringify(result.result.final, null, 2)}</pre>
              )}
              {result.result?.plan && result.result.plan.length > 0 && (
                <div className="instruct-plan">plan: {result.result.plan.join(' → ')}</div>
              )}
            </>
          ) : loading ? (
            <div className="log-meta">{result.status}</div>
          ) : null
        )}
      </div>
    </div>
  )
}
