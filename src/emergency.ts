import type { Snapshot } from './api'

// Emergency = the CORE stack is degraded. The load-bearing model is the CODER on port 8000 (the
// autonomy engine); its being down is a genuine emergency. On-demand models (OCR :8001, Embedding
// :8002, VL :8003) are normally down — they load on demand — so they must NOT trigger emergency.
// The gateway and appliance being down are also emergencies (dispatch / offload broken).
const CODER_PORT = 8000

export function emergencyActive(data: Snapshot): boolean {
  const status = data.status
  if (!status) return false

  if (!Array.isArray(status.models)) return true
  const coders = status.models.filter((m) => m && m.port === CODER_PORT)
  if (coders.length !== 1 || coders[0].up !== true) return true

  if (status.gateway?.up !== true) return true
  if (status.appliance?.up !== true) return true

  return false
}
