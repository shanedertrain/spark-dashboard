# Spark Dashboard — agent guide

This repo is the **Vite + React + TypeScript** frontend for the Spark oversight dashboard.
It is the human's one window into the 24/7 self-improvement loop.

## Architecture

- **Frontend**: Vite + React + TypeScript, built to `dist/` (committed, served offline by FastAPI StaticFiles in the parent `spark-coordinator` repo)
- **API contract**: The JSON `/api/*` endpoints and their Python providers (`dashboard/*_data.py` in `spark-coordinator`) are **frozen**. React consumes them via `src/api.ts`.
- **Tests**: Vitest + React Testing Library under jsdom (`src/**/__tests__/*.test.tsx`). Behavior tests pin the UI; the TS mutation verifier (`driver/ts_gate_verify.py` in the parent repo) mutation-verifies TS gates.
- **Lint**: Biome (`npm run lint`) — the TS analogue of ruff.
- **Offline**: No CDN. The `dist`-scan test enforces no external `http(s)://` hosts. Fonts and deps are bundled.

## The agent model

The system has evolved from a **3-tier agent model** (Driver → Engineer → Coordination) to a
**single agent with 3 subagents** (Build, Gate, QA). The MAGI visualization now represents
this: one agent orchestrating three specialized subagents, rather than three independent
agents that must reach consensus.

### MAGI representation

- **One agent** (the orchestrator) with three **subagents**:
  - **BUILD** — writes code and tests
  - **GATE** — mutation-verifies the gate has teeth
  - **QA** — independent adversarial review
- The MAGI display shows the single agent at the center, with three subagent panels orbiting it
- State: idle (no work) → active (one subagent running) → agreed (all passed) → rejected (one subagent failed)

## Delegation

- **UI behavior** is delegatable via the jsdom oracle (Vitest + RTL)
- **UI visual/layout** is operator-owned (VL advisory gate available)
- **Data providers** (`dashboard/*_data.py`) are in the parent `spark-coordinator` repo and are frozen

## Building

```bash
npm ci
npm run build    # tsc --noEmit && vite build → dist/
npm test         # vitest run
npm run lint     # biome lint src
```

## Serving

The parent `spark-coordinator` repo's `dashboard/app.py` serves `dist/` via FastAPI StaticFiles
on the Spark's Tailscale IP `:8120`. No node at serve time.
