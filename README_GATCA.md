This OpenClaw repository is used as the host runtime service for the GATCA system.

It owns:

- runtime initialization
- external agent loading
- invocation routing
- optional result normalization
- hosted agent implementation source that has been migrated into this repo

Migrated hosted agents currently owned in this repository:

- `agents/dialog_agent/`
- `agents/execution_plan_reasoning_agent/`
- `agents/skill_agent/`

Hosted runtime discovery now resolves directly from repo-local `agents/`.

Frozen interfaces:

- `OC_AGENT_INVOKE_REQUEST_V1`
- `OC_AGENT_INVOKE_RESULT_V1`
- `OC_DIALOG_AGENT_HANDOFF_V1 -> BC_INGEST_REQUEST_V1`
- robot boundary schemas in `src/gatca/runtime/interface-boundary.ts`
- runtime endpoint boundary `http://runtime-host:18789`
- platform repo split compatibility relies on these frozen contracts, not on importing code from `~/workspaces/backend` or `~/workspaces/frontend`

Workspace layout:

- `agents/` holds hosted agent source of truth
- `src/gatca/runtime/` holds the hosted runtime host
- `src/gateway/` holds gateway routing and hosted runtime invocation entrypoints
- cloud-host workspace layout is initialized by `pnpm gatca:workspace:init`
- target layout is `~/workspaces/{openclaw-docker,robot-runtime-cloud,backend,frontend}` plus `~/opclaw_worker`
- `openclaw-docker` is now the OpenClaw runtime repo root itself and is scaffolded with `Dockerfile` and `docker-compose.yml`
- `robot-runtime-cloud` is scaffolded as a separate workspace module with `mqtt_bridge/`, `robot_dispatcher/`, `robot_state/`, and `runtime_entry/`
- `opclaw_worker` is scaffolded with `builder_core/`, `change_runner/`, `codex_interface/`, and `logs/`
- runtime repo operationalization assets are scaffolded by `pnpm gatca:workspace:init`, including remote placeholders and `.github/workflows/runtime-smoke.yml`

See:
docs/GATCA_RUNTIME_CONTEXT.md
docs/GATCA_OC_AGENT_SPEC.md
