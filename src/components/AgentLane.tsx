import { useEffect, useState } from 'react'
import { fetchAgentLanes, type AgentLanes } from '../api'

export type Lane = 'build' | 'gate' | 'qa'

export function useAgentLanes(id: string) {
  const [data, setData] = useState<AgentLanes | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Poll the trace so an in-flight run's log refreshes as each turn completes (was a one-shot fetch
  // that froze on the first snapshot). A later poll failure keeps the last good data on screen; the
  // error state is only shown if the very first load fails.
  useEffect(() => {
    let cancelled = false
    let hasData = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const controller = new AbortController()
    setData(null)
    setError(null)

    const load = async () => {
      try {
        const res = await fetchAgentLanes(id, controller.signal)
        if (cancelled) return
        hasData = true
        setData(res) // absent `found` = ok; only found===false is not-found
        setError(null)
      } catch (err) {
        if (cancelled || controller.signal.aborted) return
        if (!hasData) setError(err instanceof Error ? err.message : 'Unknown error')
      } finally {
        if (!cancelled) timer = setTimeout(load, 2000)
      }
    }

    load()
    return () => {
      cancelled = true
      controller.abort()
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [id])

  return { data, error }
}

export function AgentLaneView({ data, error, lane }: {
  data: AgentLanes | null; error: string | null; lane: Lane
}) {
  if (error) {
    return <div className="log-meta">Failed to load.</div>
  }

  if (!data) {
    return <div className="log-meta">loading…</div>
  }

  if (data.found === false) {
    return <div className="log-meta">No data.</div>
  }

  const L = data[lane]
  if (!L) {
    return <div className="log-meta">No data for lane.</div>
  }

  return (
    <div className="agent-lane">
      <div className="magi-detail-head">
        <span>{L.subagent || lane.toUpperCase()}</span>
        <span>{L.role}</span>
      </div>

      {lane === 'build' && (
        <>
          <div className="log-meta">Status: {L.status}</div>
          <pre className="log-tests">{L.diff}</pre>
        </>
      )}

      {lane === 'gate' && (
        <>
          <div className="log-meta">Verdict: {L.verdict}</div>
          <div className="log-meta">Rounds: {L.rounds}</div>
          {L.counterexample && (
            <pre className="log-tests">{L.counterexample}</pre>
          )}
        </>
      )}

      {lane === 'qa' && (
        <>
          <div className="log-meta">Outcome: {L.outcome}</div>
          <div className="log-meta">Status: {L.status}</div>
          <pre className="log-tests">{L.test}</pre>
          {L.output && (
            <pre className="log-tests">{L.output}</pre>
          )}
        </>
      )}
    </div>
  )
}

export function AgentLane({ id, lane }: { id: string; lane: Lane }) {
  const { data, error } = useAgentLanes(id)
  return <AgentLaneView data={data} error={error} lane={lane} />
}
