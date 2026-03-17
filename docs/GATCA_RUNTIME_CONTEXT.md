# GATCA OpenClaw Runtime Context

Version: 1.0  
Status: Runtime Context Document  
Applies to: OpenClaw repository used by the GATCA system

---

# 1. Purpose

This document explains **how the OpenClaw repository is used within the GATCA system**.

It exists primarily for:

- developers
- AI coding assistants (e.g., Codex)
- contributors working inside the OpenClaw repository

Its purpose is to prevent confusion between:

- upstream OpenClaw functionality
- GATCA-specific integration requirements

---

# 2. Repository Role

This repository provides the **OpenClaw runtime environment**.

Within the GATCA system, its role is:

> Agent Runtime Container

The OpenClaw runtime hosts conversational and reasoning agents but **does not contain the GATCA governance core**.

---

# 3. System Boundary

The GATCA system consists of multiple components located in different repositories.

## GATCA Core System

Located in:

```
~/gatca_plateform_docker
```

Responsible for:

- BC (Behavior Core)
- EC (Experience Core)
- CC (Cognitive Core)
- governance decisions
- task lifecycle
- robot execution orchestration

This repository **must not reimplement these responsibilities**.

---

## OpenClaw Runtime

Located in:

```
~/openclaw
```

Responsible for:

- runtime initialization
- hosted agent configuration loading
- hosted agent registration
- invocation routing
- structured result return
- optional result normalization

This repository is a host runtime with repo-local hosted agents.

Hosted agent source code is located in:

```
agents/
```

OpenClaw loads those agents dynamically through each agent's authoritative runtime entrypoint:

```
runtime_entry.mjs
```

---

# 4. Agent Types Used by GATCA

The GATCA system defines three agent categories that run inside the OpenClaw host runtime.

## Dialog Agent

Handles:

- conversation
- intent parsing
- clarification

Output:

```
OC_DIALOG_AGENT_HANDOFF_V1
```

Sent to:

```
BC Ingest Gateway
```

---

## Execution Plan Reasoning Agent

Provides:

- plan suggestion
- task decomposition
- reasoning assistance

Invocation source:

```
BC Planner
```

Important:

The agent **does not decide execution**.

---

## Skill Agent

Provides:

- external capabilities
- API integrations
- data retrieval
- service operations

Invocation source:

```
BC Runtime
```

---

# 5. Architectural Rule

OpenClaw **must remain a capability layer**.

It must not implement:

- governance policy
- task lifecycle control
- execution orchestration
- robot control logic

Those responsibilities belong exclusively to the GATCA cores.

---

# 6. Invocation Boundary

All OpenClaw agents must support the standard invocation contracts.

Request:

```
OC_AGENT_INVOKE_REQUEST_V1
```

Response:

```
OC_AGENT_INVOKE_RESULT_V1
```

These contracts define the boundary between:

```
GATCA runtime
and
OpenClaw runtime
```

This boundary is contract-based. It must remain valid even when platform repositories are physically split into sibling workspaces such as `~/workspaces/backend` and `~/workspaces/frontend`.

---

# 7. Configuration Model

Agents are configured through YAML configuration files stored with each hosted agent.

Typical location:

```
agents/<agent_name>/resources/<agent_name>.yaml
```

Example:

```
~/gatca_plateform_docker/openclaw_agents/dialog_agent/resources/dialog_agent.yaml
~/gatca_plateform_docker/openclaw_agents/execution_plan_reasoning_agent/resources/execution_plan_reasoning_agent.yaml
~/gatca_plateform_docker/openclaw_agents/skill_agent/resources/skill_agent.yaml
```

Configuration should include:

- runtime_entry
- provider
- model
- endpoint
- timeout
- retries

---

# 8. Development Rules

When modifying this repository:

Developers and AI tools must follow these rules.

### Rule 1

Do not introduce governance logic here.

Governance belongs to:

```
CC (Cognitive Core)
```

---

### Rule 2

Do not introduce task lifecycle management.

Task lifecycle belongs to:

```
EC (Experience Core)
```

---

### Rule 3

Do not implement robot execution control.

Robot execution belongs to:

```
BC Runtime
```

---

### Rule 4

Do not move governance, backend, or robot runtime cloud logic into this repository.

Hosted agent source may live here, but governance and platform ownership boundaries remain external.

---

### Rule 5

OpenClaw must load hosted agents only through:

```
runtime_entry.mjs
```

Python `agent.py` may exist in the external project, but it is not the OpenClaw host runtime loading target.

---

### Rule 6

Agents should remain stateless where possible.

Conversation state should be minimal and externalizable.

---

# 9. Where to Find GATCA Specifications

The authoritative system specifications are located in the GATCA repository:

```
~/gatca_plateform_docker
```

Key specification directories:

```
openspec/specs/design/architecture/
openspec/specs/design/dialog-system/
```

Important documents include:

- GATCA Governed Cognitive Architecture Specification
- Dialog Agent Specification
- Conversation Lifecycle Specification
- Conversation–Trace–Task State Machine Specification

---

# 10. Relationship with Upstream OpenClaw

This repository may originate from upstream OpenClaw.

When upgrading or syncing upstream changes:

- upstream runtime architecture should remain intact
- GATCA integration should be implemented as extensions

Avoid modifying upstream core components unnecessarily.

---

# 11. Summary

OpenClaw in the GATCA system provides:

- conversational agents
- reasoning agents
- skill execution agents

GATCA provides:

- governance
- cognition
- task lifecycle
- execution orchestration

Maintaining this boundary is critical to preserving the **governed cognition architecture**.
