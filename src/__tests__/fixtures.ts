// Canned API fixtures, ported verbatim from the old jsdom oracle (dashboard/uitests/dashboard.test.mjs)
// so the migrated behavior tests assert against the exact same data contract.

export const STATUS = {
  host: 'spark-node',
  models: [{ name: 'qwen', port: 8000, up: true }],
  gateway: { up: true, resident: ['qwen'], free_gib: 40 },
  appliance: { up: true },
  memory: { used_gib: 10, total_gib: 128 },
}

export const GOALS = {
  goals: [
    { id: 'g2', goal: 'Beta goal', created: '2026-07-15T09:00:00',
      counts: { done: 2, failed: 1, pending: 0, total: 3 }, active: true },
    { id: 'g1', goal: 'Alpha goal', created: '2026-07-14T10:00:00',
      counts: { done: 1, failed: 0, pending: 0, total: 1 }, active: false },
  ],
}

export const DETAIL = {
  id: 'g2', found: true, goal: 'Beta goal', created: '2026-07-15T09:00:00',
  counts: { done: 2, failed: 1, pending: 0, total: 3 },
  tasks: [{ id: 1, status: 'done', desc: 'first' }, { id: 2, status: 'failed', desc: 'second' }],
}

export const ACTIVITY = {
  activity: [
    { id: 'e1', kind: 'engineer', title: 'add stats tool', status: 'partial', updated: 1752000000,
      detail: { tasks: [{ title: 'load_run', status: 'done', gate: 'adequate' },
                        { title: 'CLI', status: 'build-failed', gate: 'n/a' }] } },
    { id: 'e2', kind: 'engineer', title: 'self-improve runstats', status: 'running', updated: 1752000200,
      detail: { phase: 'verifying-gate', task_index: 2, task_total: 3, task_title: 'aggregate_profiles' } },
    { id: 'd1', kind: 'driver', title: 'fix the linter', status: 'running', updated: 1752000100,
      detail: { tests: 'pass' } },
    { id: 'a4', kind: 'engineer', title: 'ship retry backoff', status: 'success', updated: 1752000300,
      detail: { tasks: [{ title: 'backoff', status: 'done', gate: 'adequate' }] } },
  ],
}

export const METRICS = {
  metrics: { count: 3, successes: 2, success_rate: 0.6667,
    mean_wall_s: 12.3, mean_completion_tokens: 456, mean_steps: 7.5 },
  summary: {
    success_rate_by_kind: { driver: 1.0, engineer: 0.5 },
    throughput_per_hour_24h: 3,
    token_efficiency: 12.5,
    wall_time_percentiles: { '50': 40, '90': 120, '99': 200 },
  },
  slowest: [{ kind: 'engineer', duration_s: 200 }],
}

export const PROFILE = {
  profile: { runs: 4, status_counts: { success: 3, blocked: 1 },
    tool_counts: { read_file: 20, write_file: 8, edit_file: 5 }, total_failed_steps: 2 },
}

// The digest is now the approve/gate OVERLAY on the unified Activity feed — its entries carry the
// run `id` so the Activity panel joins them onto the matching activity rows. 'a4' is a completed,
// mergeable run (shows Approve); 'e1' needs review (flag + gate/guard meta).
export const DIGEST = {
  summary: { success: 1, partial: 1, failed: 0, 'guards-failed': 0, error: 0 },
  total: 2, success_rate: 0.5, needs_review: 1, window_hours: 24,
  entries: [
    { id: 'a4', kind: 'engineer', title: 'ship retry backoff', status: 'success', when: 1752000300,
      needs_review: false, branch: 'si/clean', mergeable: true,
      tasks: [{ title: 'backoff', status: 'done', gate: 'adequate', guard: 'clean' }] },
    { id: 'e1', kind: 'engineer', title: 'add stats tool', status: 'partial', when: 1752000000,
      needs_review: true, branch: 'si/stats', mergeable: false,
      tasks: [{ title: 't1', status: 'done', gate: 'adequate', guard: 'clean' },
              { title: 't2', status: 'build-failed', gate: 'n/a', guard: 'n/a' }] },
  ],
}

export const CANARY = {
  last: { deployed: false, rolled_back: true, healthy: false,
    detail: 'canary failed -> rolled back: unhealthy: api/digest' },
  events: [
    { event: 'rolled-back', detail: null },
    { event: 'canary', detail: 'unhealthy: api/digest' },
    { event: 'deployed', detail: null },
  ],
  deploys: [
    // newest first: a rolled-back deploy, then a healthy one — each with enriched commit details
    { merge_sha: 'bbb222', healthy: false, rolled_back: true, detail: 'unhealthy: api/digest',
      deployed_at: '2026-07-17T08:05:00+00:00',
      commit: { short_id: 'bbb222', subject: 'flaky metric change', body: 'full body here',
                author_name: 'spark-engineer', commit_date: '2026-07-17T08:00:00+00:00' } },
    { merge_sha: 'aaa111', healthy: true, rolled_back: false, detail: 'all healthy',
      deployed_at: '2026-07-16T20:03:00+00:00',
      commit: { short_id: 'aaa111', subject: 'add retry backoff helper', body: 'the body',
                author_name: 'spark-engineer', commit_date: '2026-07-16T20:00:00+00:00' } },
  ],
}

export const QUEUE = {
  queued: [
    { branch: 'si/flaky', title: 'flaky feature', reasons: ['re-verification failed'], detail: 're-verify failed' },
    { branch: 'si/partial', title: 'half-built', reasons: ["run status is 'partial', not success"], detail: 'record pre-filter failed' },
  ],
}

export const FLEET = {
  fleet: [
    { name: 'code', port: 8000, role: 'code', up: true, running: 1, waiting: 0, prompt_tokens: 78902, generation_tokens: 533, kv_pct: 42 },
    { name: 'router', port: 8004, role: 'router', up: true, running: 0, waiting: 0, prompt_tokens: 12, generation_tokens: 4, kv_pct: 15 },
    { name: 'vl', port: 8003, role: 'vl', up: false, running: 0, waiting: 0, prompt_tokens: 0, generation_tokens: 0, kv_pct: 0 },
    { name: 'ocr', port: 8001, role: 'ocr', up: false, running: 0, waiting: 0, prompt_tokens: 0, generation_tokens: 0, kv_pct: 0 },
    { name: 'embed', port: 8002, role: 'embed', up: true, running: 0, waiting: 0, prompt_tokens: 5, generation_tokens: 0, kv_pct: 7 },
  ],
}

export const AGENT_RUNS = {
  // newest-first, as the provider returns them
  runs: [
    { id: 'r2', kind: 'engineer', title: 'fleet-status provider', status: 'success', created: 1752000000,
      updated: 1752000456, has_trace: true, steps: 8, wall_s: 456, prompt_tokens: 78902, completion_tokens: 533 },
    { id: 'r1', kind: 'driver', title: 'fix the deploys misread', status: 'success', created: 1751990000,
      updated: 1751990120, has_trace: false, steps: 0, wall_s: 0, prompt_tokens: 0, completion_tokens: 0 },
  ],
}

// /api/agent-run?id=r2&mode=clean — headline steps only (no observation/content/args)
export const AGENT_RUN_CLEAN = {
  found: true, mode: 'clean', summary: 'All tests pass. Implemented fleet_status with robust parsing.',
  steps: [
    { n: 1, tool: 'read_file', ok: true },
    { n: 2, tool: 'write_file', ok: true },
  ],
}

// /api/agent-run?id=r2&mode=full — full transcript, observations included
export const AGENT_RUN_FULL = {
  found: true, mode: 'full', summary: 'All tests pass. Implemented fleet_status with robust parsing.',
  steps: [
    { n: 1, tool: 'read_file', ok: true, args: { path: 'dashboard/fleet_status.py' },
      observation: 'OBS-FLEET-CONTENTS', content: '', latency_s: 1.4, completion_tokens: 59 },
    { n: 2, tool: 'write_file', ok: true, args: { path: 'tests/test_fleet_status.py' },
      observation: 'OBS-WROTE-TESTS', content: 'def test…', latency_s: 2.1, completion_tokens: 210 },
  ],
}

export const BACKLOG = {
  counts: { open: 2, closed: 1 },
  next: { id: 'bd-1', title: 'Add retry backoff helper', rationale: 'advances the reliability goal', priority: 0 },
  items: [
    { id: 'bd-1', title: 'Add retry backoff helper', source: 'generated', priority: 0, status: 'open' },
    { id: 'bd-2', title: 'Latency percentile metric', source: 'generated', priority: 3, status: 'open' },
    { id: 'bd-0', title: 'Digest sparkline', source: 'generated', priority: 4, status: 'closed' },
  ],
}

export const AGENT_LANES = {
  id: 'e1', title: 'add stats tool',
  build: { agent: 'MELCHIOR', role: 'BUILD', status: 'done', seconds: 63.1,
           diff: 'diff --git a/x b/x\n+def load_run(): ...' },
  gate: { agent: 'BALTHASAR', role: 'GATE', verdict: 'adequate', rounds: 2, seconds: 7,
          counterexample: 'load_run(5, 5) -> 0.0' },
  qa: { agent: 'CASPER', role: 'QA', outcome: 'agree', status: 'pass', seconds: 40,
        test: 'def test_adversarial(): assert ...', output: 'exit=0\n....' },
}

export const TELEMETRY = {
  gpu_temp_c: 38, power_w: 10.5, gpu_util_pct: 0, tokens_per_sec: 12.3, tokens_ok: true, ok: true,
}
