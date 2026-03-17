# GATCA OpenClaw Agent Specification

Version: 1.0  
Status: Integration Specification  
Applies to: OpenClaw Runtime used by the GATCA system

---

# 1. Purpose

This document defines how **OpenClaw agents are used within the GATCA architecture**.

It is **not a replacement for the upstream OpenClaw documentation**.

Instead, it provides a **GATCA-specific integration specification** describing:

- how OpenClaw is used in the GATCA system
- what types of agents exist
- which responsibilities belong to OpenClaw
- which responsibilities belong to GATCA cores

---

# 2. Architectural Role of OpenClaw

Within the GATCA system, OpenClaw acts as an:

> **Agent Runtime Container**

It provides an execution environment for conversational and reasoning agents.

For the current hosted runtime integration, OpenClaw is the runtime host for repo-local hosted agents under:

```
agents/
```

OpenClaw is **not part of the GATCA governance core**.

The governance core consists of:

> BC — Behavior Core  
> EC — Experience Core  
> CC — Cognitive Core

OpenClaw only provides external capabilities that can be invoked by these cores.

---

# 3. OpenClaw Agent Types in GATCA

The GATCA integration defines three agent categories.

## 3.1 Dialog / Intent Parsing Agent

Primary responsibilities:

- user conversation handling
- intent parsing
- clarification dialogue
- conversation state management
- structured intent extraction

Output:

> OC_DIALOG_AGENT_HANDOFF_V1

The output is passed to:

> BC Ingest Gateway

The Dialog Agent **does not execute tasks**.

---

## 3.2 Execution Plan Reasoning Agent

This agent provides **planning assistance**.

Responsibilities:

- task interpretation
- step decomposition
- dependency reasoning
- execution plan suggestion

Invocation source:

> BC Planner

Important rule:

The reasoning agent **does not decide execution**.

BC Planner retains full decision authority.

---

## 3.3 Skill Agent

Skill Agents provide **online execution capabilities**.

Typical skills include:

- API invocation
- data retrieval
- service integration
- notifications
- external system interaction

Invocation source:

> BC Runtime

Skill Agents must return structured results.

They do **not control task lifecycle**.

---

# 4. Agent Invocation Model

All agents must support the standard OpenClaw invocation interface.

Invocation request:

> OC_AGENT_INVOKE_REQUEST_V1

Invocation result:

> OC_AGENT_INVOKE_RESULT_V1

These contracts define the boundary between:

> GATCA Runtime  
> and  
> OpenClaw Agent Runtime

---

# 5. Responsibility Boundaries

OpenClaw agents **must not perform governance decisions**.

Governance decisions belong exclusively to:

> Cognitive Core (CC)

Similarly, task lifecycle management belongs to:

> Experience Core (EC)

Execution orchestration belongs to:

> Behavior Core (BC)

OpenClaw agents are **supporting capabilities**, not core authorities.

---

# 6. Agent Configuration

Each agent must be configured through YAML configuration files.

Typical structure:

> agent_name  
> enabled  
> provider  
> model  
> endpoint  
> timeout_seconds  
> retries  
> capabilities

Configuration files are expected under hosted agent resource directories.

Current repo-local examples:

> agents/dialog_agent/resources/dialog_agent.yaml  
> agents/execution_plan_reasoning_agent/resources/execution_plan_reasoning_agent.yaml  
> agents/skill_agent/resources/skill_agent.yaml

Each config must declare the OpenClaw runtime entrypoint used by the host runtime:

> runtime_entry.mjs

OpenClaw must dynamically import `runtime_entry.mjs`. It must not load Python agent modules directly.

---

# 7. Deployment Model

OpenClaw runs as a separate runtime environment from GATCA.

Typical deployment topology:

User  
→ Channel Layer  
→ GATCA Backend  
→ OpenClaw Runtime  
→ Agent Execution

This separation ensures that:

- GATCA governance remains authoritative
- OpenClaw provides flexible agent capability
- GATCA retains agent source ownership while OpenClaw retains runtime host ownership

---

# 8. Reference Specifications

The authoritative GATCA architecture documents are located in the GATCA repository:

```
~/gatca_plateform_docker/
```

Relevant specifications include:

- GATCA Governed Cognitive Architecture Specification
- Conversation Lifecycle Specification
- Conversation–Trace–Task State Machine Specification
- Dialog Agent Specification

OpenClaw agents must comply with these specifications when used within the GATCA system.

---

# 9. Upstream OpenClaw Documentation

This document does not replace upstream OpenClaw documentation.

Refer to upstream documentation for:

- OpenClaw runtime architecture
- agent framework design
- CLI tooling
- provider integrations

This file only defines **GATCA integration rules**.

---

# 10. Summary

Within the GATCA architecture:

OpenClaw provides:

- conversation agents
- reasoning agents
- skill execution agents

GATCA provides:

- governance
- task lifecycle
- execution control

This separation ensures that the GATCA system maintains **governed cognition**, while OpenClaw supplies **flexible agent capabilities**.
