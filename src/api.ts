// Types + fetch helpers for the frozen JSON /api/* contract. The Python providers
// (dashboard/*_data.py) are the source of truth for these shapes; React only consumes them.

export interface Model { name: string; port: number; up: boolean }
export interface Status {
  host?: string
  models: Model[]
  gateway?: { up?: boolean; resident?: string[]; free_gib?: number }
  appliance?: { up?: boolean }
  memory?: { used_gib: number; total_gib: number }
}

export interface Counts { done?: number; failed?: number; pending?: number; total?: number }
export interface GoalSummary {
  id: string; goal?: string; created?: string; counts?: Counts; active?: boolean
}
export interface Goals { goals: GoalSummary[] }
export interface GoalTask { id: number; status: string; desc: string }
export interface GoalDetail {
  id: string; found?: boolean; goal?: string; created?: string; counts?: Counts; tasks?: GoalTask[]
}

export interface ActivityDetail {
  phase?: string; task_index?: number; task_total?: number; task_title?: string
  stage?: string
  tasks?: { title?: string; status: string; gate?: string }[]
  files?: string[]
  [k: string]: unknown
}
export interface ActivityItem {
  id: string; kind: string; title?: string; status: string; updated?: number
  source?: string
  detail?: ActivityDetail
}
export interface Activity { activity: ActivityItem[] }

export interface Metrics {
  metrics: {
    count?: number; successes?: number; success_rate?: number
    mean_wall_s?: number; mean_completion_tokens?: number; mean_steps?: number
  }
  summary?: {
    success_rate_by_kind?: Record<string, number>
    throughput_per_hour_24h?: number
    token_efficiency?: number
    wall_time_percentiles?: Record<string, number>
  }
  slowest?: { kind: string; duration_s: number }[]
}

export interface Profile {
  profile: {
    runs?: number; status_counts?: Record<string, number>
    tool_counts?: Record<string, number>; total_failed_steps?: number
  }
}

export interface DigestTask { title?: string; status: string; gate?: string; guard?: string }
export interface DigestEntry {
  id?: string; kind?: string; phase?: string | null
  title?: string; status: string; when?: number; needs_review?: boolean
  branch?: string; mergeable?: boolean; tasks?: DigestTask[]
}
export interface Digest {
  summary?: Record<string, number>; total?: number; success_rate?: number
  needs_review?: number; window_hours?: number; entries: DigestEntry[]
}

export interface CanaryEvent { event: string; detail?: string | null }
export interface CommitDetails {
  short_id: string; subject: string; body: string; author_name: string; commit_date: string
}
export interface DeployEntry {
  merge_sha?: string | null; healthy?: boolean | null; rolled_back?: boolean | null
  detail?: string | null; commit?: CommitDetails | null
  deployed_at?: string | null   // when the canary deploy was logged (ISO); null for pre-timestamp logs
}
export interface Canary {
  last?: { deployed?: boolean; rolled_back?: boolean; healthy?: boolean; detail?: string } | null
  events: CanaryEvent[]
  deploys?: DeployEntry[]
}

export interface QueueItem { branch?: string; title?: string; reasons?: string[]; detail?: string }
export interface Queue { queued: QueueItem[] }

export interface BacklogItem {
  id: string; title?: string; source?: string; priority?: number; status: string
}
export interface Backlog {
  counts?: { open?: number; closed?: number; pending?: number }
  next?: { id: string; title?: string; rationale?: string; priority?: number } | null
  items: BacklogItem[]
}

// The model fleet strip (/api/fleet -> {fleet: [...]}); one entry per served model, shape from
// dashboard/fleet_status.py. `up` is the live health; the counts come from vLLM /metrics.
export interface FleetModel {
  name: string; port: number; role?: string; up: boolean
  running?: number; waiting?: number; prompt_tokens?: number; generation_tokens?: number
  kv_pct?: number
}
export interface Fleet { fleet: FleetModel[] }

// The agent model: a single agent with three subagents (BUILD, GATE, QA).
// Each run's agent_tokens tracks tokens per subagent.
export interface AgentRunItem {
  id: string; kind?: string; title?: string; status?: string; created?: number; updated?: number
  has_trace: boolean; steps: number; wall_s?: number; prompt_tokens?: number; completion_tokens?: number
  stage?: string | null    // the decisive stage (build-failed|gate-failed|…|done) — drives the MAGI split-vote
  agent_tokens?: { BUILD?: number; GATE?: number; QA?: number } | null
  agent?: string           // the orchestrating agent (e.g. "engineer", "driver")
}
export interface AgentRuns { runs: AgentRunItem[] }

// The full dashboard snapshot the poll assembles. `null` = not yet loaded / fetch failed.
export interface Telemetry { gpu_temp_c: number|null; power_w: number|null;
           gpu_util_pct: number|null; tokens_per_sec: number; tokens_ok: boolean; ok: boolean }

export interface Snapshot {
  status: Status | null
  goals: Goals | null
  activity: Activity | null
  metrics: Metrics | null
  profile: Profile | null
  digest: Digest | null
  canary: Canary | null
  queue: Queue | null
  backlog: Backlog | null
  fleet: Fleet | null
  agentRuns: AgentRuns | null
  telemetry: Telemetry | null
}

type JsonRecord = Record<string, unknown>
type Validator<T> = (value: unknown) => value is T

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isRecordArray = (value: unknown): value is JsonRecord[] =>
  Array.isArray(value) && value.every(isRecord)

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const isNonNegativeSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const optional = (record: JsonRecord, key: string, validate: (value: unknown) => boolean): boolean =>
  record[key] === undefined || validate(record[key])

const optionalNullable = (
  record: JsonRecord, key: string, validate: (value: unknown) => boolean,
): boolean => record[key] === undefined || record[key] === null || validate(record[key])

const isString: Validator<string> = (value): value is string => typeof value === 'string'
const isBoolean: Validator<boolean> = (value): value is boolean => typeof value === 'boolean'
const isStringArray: Validator<string[]> = (value): value is string[] =>
  Array.isArray(value) && value.every(isString)
const isNonBlankString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0
const isNonBlankStringArray: Validator<string[]> = (value): value is string[] =>
  Array.isArray(value) && value.every(isNonBlankString)
const isNumberMap = (value: unknown): boolean =>
  isRecord(value) && Object.values(value).every(isFiniteNumber)
const isCounts = (value: unknown): boolean =>
  isRecord(value) && ['done', 'failed', 'pending', 'total'].every((key) =>
    optional(value, key, isFiniteNumber))

const optionalStrings = (record: JsonRecord, keys: string[]): boolean =>
  keys.every((key) => optional(record, key, isString))
const optionalNumbers = (record: JsonRecord, keys: string[]): boolean =>
  keys.every((key) => optional(record, key, isFiniteNumber))
const optionalBooleans = (record: JsonRecord, keys: string[]): boolean =>
  keys.every((key) => optional(record, key, isBoolean))

const isDigestTask = (value: unknown): boolean =>
  isRecord(value) && typeof value.status === 'string'
  && optionalStrings(value, ['title', 'gate', 'guard'])

const isActivityTask = (value: unknown): boolean =>
  isRecord(value) && typeof value.status === 'string'
  && optionalStrings(value, ['title', 'gate'])

const isActivityDetail = (value: unknown): boolean => {
  if (!isRecord(value) || !optionalStrings(value, ['phase', 'task_title', 'stage'])
    || !optionalNumbers(value, ['task_index', 'task_total'])) return false
  if (value.tasks !== undefined
    && (!Array.isArray(value.tasks) || !value.tasks.every(isActivityTask))) return false
  return value.files === undefined || isStringArray(value.files)
}

const isActivity: Validator<Activity> = (value): value is Activity =>
  isRecord(value) && isRecordArray(value.activity)
  && value.activity.every((item) => typeof item.id === 'string'
    && typeof item.kind === 'string' && typeof item.status === 'string'
    && optionalStrings(item, ['title', 'source']) && optionalNumbers(item, ['updated'])
    && optional(item, 'detail', isActivityDetail))

const isStatus: Validator<Status> = (value): value is Status => {
  if (!isRecord(value) || !isRecordArray(value.models)) return false
  if (!value.models.every((model) => typeof model.name === 'string'
    && isFiniteNumber(model.port) && typeof model.up === 'boolean')) return false
  const gateway = value.gateway
  const appliance = value.appliance
  if (!isRecord(gateway) || typeof gateway.up !== 'boolean') return false
  if (!isRecord(appliance) || typeof appliance.up !== 'boolean') return false
  if (gateway.free_gib !== undefined && !isFiniteNumber(gateway.free_gib)) return false
  if (value.memory !== undefined) {
    if (!isRecord(value.memory) || !isFiniteNumber(value.memory.used_gib)
      || !isFiniteNumber(value.memory.total_gib)) return false
  }
  return value.host === undefined || typeof value.host === 'string'
}

const isGoals: Validator<Goals> = (value): value is Goals =>
  isRecord(value) && isRecordArray(value.goals)
  && value.goals.every((goal) => typeof goal.id === 'string'
    && optionalStrings(goal, ['goal', 'created'])
    && optional(goal, 'counts', isCounts) && optional(goal, 'active', isBoolean))

const isMetrics: Validator<Metrics> = (value): value is Metrics => {
  if (!isRecord(value) || !isRecord(value.metrics)) return false
  if (!Object.values(value.metrics).every((metric) => metric === undefined || isFiniteNumber(metric))) {
    return false
  }
  if (value.summary !== undefined) {
    if (!isRecord(value.summary)
      || !optional(value.summary, 'success_rate_by_kind', isNumberMap)
      || !optional(value.summary, 'wall_time_percentiles', isNumberMap)
      || !optionalNumbers(value.summary, ['throughput_per_hour_24h', 'token_efficiency'])) {
      return false
    }
  }
  return value.slowest === undefined || (isRecordArray(value.slowest)
    && value.slowest.every((run) => isNonBlankString(run.kind) && isFiniteNumber(run.duration_s)))
}

const isProfile: Validator<Profile> = (value): value is Profile => {
  if (!isRecord(value) || !isRecord(value.profile)) return false
  return optionalNumbers(value.profile, ['runs', 'total_failed_steps'])
    && optional(value.profile, 'status_counts', isNumberMap)
    && optional(value.profile, 'tool_counts', isNumberMap)
}

const isDigest: Validator<Digest> = (value): value is Digest =>
  isRecord(value) && isRecordArray(value.entries)
  && optional(value, 'summary', isNumberMap)
  && optionalNumbers(value, ['total', 'success_rate', 'needs_review', 'window_hours'])
  && value.entries.every((entry) => typeof entry.status === 'string'
    && optionalStrings(entry, ['id', 'kind', 'title', 'branch'])
    && optionalNullable(entry, 'phase', isString)
    && optionalNumbers(entry, ['when'])
    && optionalBooleans(entry, ['needs_review', 'mergeable'])
    && (entry.tasks === undefined
      || (Array.isArray(entry.tasks) && entry.tasks.every(isDigestTask))))

const nullableString = (value: unknown): boolean => value === null || typeof value === 'string'
const nullableBoolean = (value: unknown): boolean => value === null || typeof value === 'boolean'

const isCommit = (value: unknown): boolean =>
  isRecord(value) && ['short_id', 'subject', 'body', 'author_name', 'commit_date']
    .every((key) => typeof value[key] === 'string')

const isDeploy = (value: unknown): boolean =>
  isRecord(value)
  && ['merge_sha', 'detail', 'deployed_at'].every((key) =>
    value[key] === undefined || nullableString(value[key]))
  && ['healthy', 'rolled_back'].every((key) =>
    value[key] === undefined || nullableBoolean(value[key]))
  && (value.commit === undefined || value.commit === null || isCommit(value.commit))

const isCanary: Validator<Canary> = (value): value is Canary => {
  if (!isRecord(value) || !isRecordArray(value.events)
    || !value.events.every((event) => typeof event.event === 'string'
      && (event.detail === undefined || nullableString(event.detail)))) return false
  if (value.deploys !== undefined
    && (!Array.isArray(value.deploys) || !value.deploys.every(isDeploy))) return false
  if (value.last === undefined || value.last === null) return true
  return isRecord(value.last)
    && optionalBooleans(value.last, ['deployed', 'rolled_back', 'healthy'])
    && optional(value.last, 'detail', isString)
}

const isQueue: Validator<Queue> = (value): value is Queue =>
  isRecord(value) && isRecordArray(value.queued)
  && value.queued.every((item) => optionalStrings(item, ['branch', 'title', 'detail'])
    && optional(item, 'reasons', isStringArray))

const isBacklogItem = (value: unknown): boolean =>
  isRecord(value) && typeof value.id === 'string' && typeof value.status === 'string'
  && optionalStrings(value, ['title', 'source']) && optionalNumbers(value, ['priority'])

const isBacklog: Validator<Backlog> = (value): value is Backlog => {
  if (!isRecord(value) || !Array.isArray(value.items) || !value.items.every(isBacklogItem)) return false
  if (value.counts !== undefined
    && (!isRecord(value.counts) || !optionalNumbers(value.counts, ['open', 'closed', 'pending']))) return false
  if (value.next === undefined || value.next === null) return true
  return isRecord(value.next) && typeof value.next.id === 'string'
    && optionalStrings(value.next, ['title', 'rationale'])
    && optionalNumbers(value.next, ['priority'])
}

const isFleet: Validator<Fleet> = (value): value is Fleet =>
  isRecord(value) && isRecordArray(value.fleet)
  && value.fleet.every((model) => typeof model.name === 'string'
    && isFiniteNumber(model.port) && typeof model.up === 'boolean'
    && optionalStrings(model, ['role'])
    && optionalNumbers(model, ['running', 'waiting', 'prompt_tokens', 'generation_tokens', 'kv_pct']))

const isAgentTokens = (value: unknown): boolean =>
  value === null || (isRecord(value)
    && Object.keys(value).every((key) => ['BUILD', 'GATE', 'QA'].includes(key))
    && (value.BUILD === undefined || isNonNegativeSafeInteger(value.BUILD))
    && (value.GATE === undefined || isNonNegativeSafeInteger(value.GATE))
    && (value.QA === undefined || isNonNegativeSafeInteger(value.QA)))

const isAgentRuns: Validator<AgentRuns> = (value): value is AgentRuns =>
  isRecord(value) && isRecordArray(value.runs)
  && value.runs.every((run) => typeof run.id === 'string'
    && typeof run.has_trace === 'boolean' && isFiniteNumber(run.steps)
    && optionalStrings(run, ['kind', 'title', 'status'])
    && (run.stage === undefined || run.stage === null || typeof run.stage === 'string')
    && optionalNumbers(run, ['created', 'updated', 'wall_s', 'prompt_tokens', 'completion_tokens'])
    && optional(run, 'agent_tokens', isAgentTokens))

const isTelemetry: Validator<Telemetry> = (value): value is Telemetry => {
  if (!isRecord(value) || typeof value.ok !== 'boolean'
    || typeof value.tokens_ok !== 'boolean' || !isFiniteNumber(value.tokens_per_sec)) return false
  return ['gpu_temp_c', 'power_w', 'gpu_util_pct'].every((key) =>
    value[key] === null || isFiniteNumber(value[key]))
}

async function getJson<T>(url: string, signal?: AbortSignal, validate?: Validator<T>): Promise<T> {
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error(url + ': ' + r.status)
  const value: unknown = await r.json()
  if (validate && !validate(value)) throw new Error(url + ': invalid payload')
  return value as T
}

// A soft getter for the optional collection endpoints: fall back to a stable empty default
// (mirrors the old refresh()'s per-endpoint .catch()), so one flaky panel never blanks the page.
async function softJson<T>(url: string, fallback: T, validate: Validator<T>, signal?: AbortSignal): Promise<T> {
  try {
    return await getJson<T>(url, signal, validate)
  } catch (error) {
    if (signal?.aborted) throw error
    return fallback
  }
}

// Fetch every panel's data in parallel. status + goals are the "hard" pair (a failure here marks
// the page stale, exactly as the old refresh() threw on them); the rest degrade softly.
export async function fetchSnapshot(signal?: AbortSignal): Promise<Snapshot> {
  const batchController = new AbortController()
  const abortBatch = () => batchController.abort()
  if (signal?.aborted) abortBatch()
  else signal?.addEventListener('abort', abortBatch, { once: true })

  const hardJson = async <T>(url: string, validate: Validator<T>) => {
    try {
      return await getJson<T>(url, batchController.signal, validate)
    } catch (error) {
      abortBatch()
      throw error
    }
  }

  try {
    const [status, goals, activity, metrics, profile, digest, canary, queue, backlog, fleet, agentRuns, telemetry] =
      await Promise.all([
        hardJson<Status>('/api/status', isStatus),
        hardJson<Goals>('/api/goals', isGoals),
        softJson<Activity>('/api/activity', { activity: [] }, isActivity, batchController.signal),
        softJson<Metrics>('/api/metrics', { metrics: {} }, isMetrics, batchController.signal),
        softJson<Profile>('/api/profile', { profile: {} }, isProfile, batchController.signal),
        softJson<Digest>('/api/digest', { entries: [] }, isDigest, batchController.signal),
        softJson<Canary>('/api/canary', { events: [] }, isCanary, batchController.signal),
        softJson<Queue>('/api/queue', { queued: [] }, isQueue, batchController.signal),
        softJson<Backlog>('/api/backlog', { items: [] }, isBacklog, batchController.signal),
        softJson<Fleet>('/api/fleet', { fleet: [] }, isFleet, batchController.signal),
        softJson<AgentRuns>('/api/agent-runs', { runs: [] }, isAgentRuns, batchController.signal),
        softJson<Telemetry>('/api/telemetry', { gpu_temp_c:null, power_w:null,
          gpu_util_pct:null, tokens_per_sec:0, tokens_ok:false, ok:false }, isTelemetry, batchController.signal),
      ])
    return { status, goals, activity, metrics, profile, digest, canary, queue, backlog, fleet, agentRuns, telemetry }
  } finally {
    signal?.removeEventListener('abort', abortBatch)
  }
}

const isGoalDetail: Validator<GoalDetail> = (value): value is GoalDetail =>
  isRecord(value) && typeof value.id === 'string'
  && optionalStrings(value, ['goal', 'created'])
  && optional(value, 'found', isBoolean) && optional(value, 'counts', isCounts)
  && (value.tasks === undefined || (isRecordArray(value.tasks)
    && value.tasks.every((task) => isFiniteNumber(task.id)
      && typeof task.status === 'string' && typeof task.desc === 'string')))

export const fetchGoalDetail = (id: string) =>
  getJson<GoalDetail>('/api/goal?id=' + encodeURIComponent(id), undefined, isGoalDetail)

// A subagent's input for a coder run — feeds the MAGI subagent lanes (build / gate / qa).
// The single agent has three subagents; each lane shows that subagent's contribution.
export interface AgentLane {
  subagent?: string | null; role?: string | null; status?: string | null; seconds?: number | null
  diff?: string | null                                   // BUILD
  verdict?: string | null; rounds?: number | null; counterexample?: string | null  // GATE
  outcome?: string | null; test?: string | null; output?: string | null  // QA
  adjudication?: string | null
}
export interface AgentLanes { found?: boolean; id?: string; title?: string | null;
  build?: AgentLane; gate?: AgentLane; qa?: AgentLane }

const isAgentLane = (value: unknown): boolean =>
  isRecord(value)
  && ['subagent', 'agent', 'role', 'status', 'diff', 'verdict', 'counterexample', 'outcome', 'test',
    'output', 'adjudication'].every((key) => optionalNullable(value, key, isString))
  && ['seconds', 'rounds'].every((key) => optionalNullable(value, key, isFiniteNumber))

const isAgentLanes: Validator<AgentLanes> = (value): value is AgentLanes =>
  isRecord(value) && optional(value, 'found', isBoolean)
  && optional(value, 'id', isString) && optional(value, 'title', nullableString)
  && ['build', 'gate', 'qa'].every((key) => optional(value, key, isAgentLane))

export const fetchAgentLanes = (id: string, signal?: AbortSignal) =>
  getJson<AgentLanes>('/api/agent-lanes?id=' + encodeURIComponent(id), signal, isAgentLanes)

// Coding-agent command interface: POST a prompt to the gateway router, GET the selectable capabilities.
export interface InstructSubmit {
  job_id?: string; position?: number; status: 'queued' | 'error'; error?: string
}
export interface InstructResult {
  ok: boolean; final?: unknown; plan?: string[]; error?: string
}
export interface InstructStatus {
  job_id?: string; status: 'queued' | 'running' | 'done' | 'error'
  result?: InstructResult | null; error?: string
}
export interface Capabilities {
  capabilities: string[]; lifecycle?: Record<string, unknown>; error?: string
}

const isInstructResult = (value: unknown): value is InstructResult =>
  isRecord(value) && typeof value.ok === 'boolean'
  && optional(value, 'plan', isNonBlankStringArray)
  && optional(value, 'error', isString)

const isInstructSubmit: Validator<InstructSubmit> = (value): value is InstructSubmit => {
  if (!isRecord(value)) return false
  if (value.status === 'error') return isNonBlankString(value.error)
  return value.status === 'queued' && isNonBlankString(value.job_id)
    && typeof value.position === 'number' && Number.isSafeInteger(value.position)
    && value.position >= 1
}

const isInstructStatus: Validator<InstructStatus> = (value): value is InstructStatus => {
  if (!isRecord(value)) return false
  if (value.status === 'error' && value.job_id === undefined) {
    return isNonBlankString(value.error)
  }
  if (!isNonBlankString(value.job_id)) return false
  if (value.status === 'queued' || value.status === 'running') {
    return value.result === undefined || value.result === null
  }
  if (!isInstructResult(value.result)) return false
  if (value.status === 'done') return value.result.ok
  if (value.status === 'error') return !value.result.ok
  return false
}

const isCapabilities: Validator<Capabilities> = (value): value is Capabilities =>
  isRecord(value) && isNonBlankStringArray(value.capabilities)
  && optional(value, 'lifecycle', isRecord)
  && optional(value, 'error', isString)

export async function instruct(prompt: string, signal?: AbortSignal): Promise<InstructSubmit> {
  try {
    const r = await fetch('/api/instruct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal,
    })
    if (!r.ok) throw new Error('/api/instruct: ' + r.status)
    const value: unknown = await r.json()
    if (!isInstructSubmit(value)) throw new Error('/api/instruct: invalid payload')
    return value
  } catch (e) {
    if (signal?.aborted) throw e
    return { status: 'error', error: errorMessage(e) }
  }
}
export async function pollInstruct(jobId: string, signal?: AbortSignal): Promise<InstructStatus> {
  const url = '/api/instruct/' + encodeURIComponent(jobId)
  try {
    if (!isNonBlankString(jobId)) throw new Error('/api/instruct: invalid job id')
    const r = await fetch(url, { signal })
    if (!r.ok) throw new Error(url + ': ' + r.status)
    const value: unknown = await r.json()
    if (!isInstructStatus(value)) throw new Error(url + ': invalid payload')
    return value
  } catch (e) {
    if (signal?.aborted) throw e
    return { status: 'error', error: errorMessage(e) }
  }
}
export const fetchCapabilities = (signal?: AbortSignal) =>
  getJson<Capabilities>('/api/capabilities', signal, isCapabilities)

function errorMessage(error: unknown): string {
  try {
    if (error instanceof Error) return error.message || error.name
    return String(error)
  } catch {
    return 'request failed'
  }
}

export interface ApproveResult {
  ok: boolean; branch?: string; merged?: boolean; tested?: string
  deployed?: boolean; detail?: string
}
export async function approve(branch: string): Promise<ApproveResult> {
  const r = await fetch('/api/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ branch }),
  })
  return r.json() as Promise<ApproveResult>
}
