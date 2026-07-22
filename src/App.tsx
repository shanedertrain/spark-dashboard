import { useEffect } from 'react'
import { useDashboardData } from './hooks/useDashboardData'
import { emergencyActive } from './emergency'
import { ModalProvider } from './hooks/useModal'
import { ExceptionQueue } from './components/ExceptionQueue'
import { Deploys } from './components/Deploys'
import { Activity } from './components/Activity'
import { Goals } from './components/Goals'
import { DriverMetrics } from './components/DriverMetrics'
import { RunSummary } from './components/RunSummary'
import { RunProfile } from './components/RunProfile'
import { Agents } from './components/Agents'
// The header clock text: connecting → "live" when connected.
function clockText(loaded: boolean, stale: boolean): string {
  if (stale) return 'disconnected'
  if (!loaded) return 'connecting…'
  return 'live'
}

export default function App() {
  const { data, loaded, stale } = useDashboardData()
  const host = data.status?.host || 'spark'

  // NERV emergency mode: when the core stack is degraded, flip <html data-mode="emergency">
  // (the CSS turns the whole surface red). Steady state removes it.
  useEffect(() => {
    const el = document.documentElement
    if (emergencyActive(data)) el.setAttribute('data-mode', 'emergency')
    else el.removeAttribute('data-mode')
  }, [data])

  return (
    <ModalProvider>
      <header>
        <div className="bar">
          <div className="brand"><b>SPARK</b><span className="tag">mission control</span></div>
          <span className="host" id="host">{host}</span>
          <div className="spacer" />
          <div className={'live' + (stale ? ' stale' : '')} id="live">
            <span className="pulse" />
            <span id="clock">{clockText(loaded, stale)}</span>
          </div>
        </div>
      </header>
      <div className="wrap">
        <div className="grid">
          <Agents data={data} />
          <Activity data={data} />
          <ExceptionQueue data={data} />
          <Deploys data={data} />
          <Goals data={data} />
          <DriverMetrics data={data} />
          <RunSummary data={data} />
          <RunProfile data={data} />
        </div>
        <div className="foot">Tailscale :8120 · tap a task or model for its agent log · refreshes every 1s</div>
      </div>
    </ModalProvider>
  )
}
