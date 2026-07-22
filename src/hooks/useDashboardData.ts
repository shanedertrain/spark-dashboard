import { useEffect, useState } from 'react'
import { fetchSnapshot, type Snapshot } from '../api'

const EMPTY: Snapshot = {
  status: null, goals: null, activity: null, metrics: null, profile: null,
  digest: null, canary: null, queue: null, backlog: null, fleet: null, agentRuns: null,
  telemetry: null,
}

export interface DashboardState {
  data: Snapshot
  /** true once the first successful poll has landed */
  loaded: boolean
  /** true when the last poll failed (the "disconnected" state) */
  stale: boolean
}

// Polls the whole dashboard every `intervalMs` (default 1s) and
// exposes {data, loaded, stale}. A failed poll marks stale (status/goals are the hard pair).
// No react-query — offline, minimal.
export function useDashboardData(intervalMs = 1000): DashboardState {
  const [data, setData] = useState<Snapshot>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [stale, setStale] = useState(false)
  useEffect(() => {
    let live = true
    let inFlight = false
    let activeController: AbortController | null = null

    const refresh = async () => {
      if (!live || inFlight) return
      inFlight = true
      const controller = new AbortController()
      activeController = controller
      try {
        const snap = await fetchSnapshot(controller.signal)
        if (!live || controller.signal.aborted) return
        setData(snap)
        setLoaded(true)
        setStale(false)
      } catch {
        if (live && !controller.signal.aborted) setStale(true)
      } finally {
        if (activeController === controller) activeController = null
        inFlight = false
      }
    }

    void refresh()
    const poll = setInterval(() => void refresh(), intervalMs)
    return () => {
      live = false
      clearInterval(poll)
      activeController?.abort()
    }
  }, [intervalMs])

  return { data, loaded, stale }
}
