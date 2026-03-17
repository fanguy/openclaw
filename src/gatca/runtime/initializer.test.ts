import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  initializeOpenClawRuntime,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
} from "./index.js";

const runtimeDir = dirname(fileURLToPath(import.meta.url));
const openClawRoot = resolve(runtimeDir, "../../..");
const agentsRoot = resolve(openClawRoot, "agents");

describe("gatca runtime initializer and router", () => {
  it("initializes the runtime from the repo-local agents root and registers migrated agents", async () => {
    const logger = {
      info: vi.fn(),
    };
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
      logger,
    });

    expect(runtime.config_root).toBe(agentsRoot);
    expect(runtime.agent_configs.map((config) => config.agent_name)).toEqual([
      "dialog_agent",
      "execution_plan_reasoning_agent",
      "skill_agent",
    ]);
    expect(runtime.registry.list()).toHaveLength(3);
    expect(logger.info).toHaveBeenCalledWith(
      "openclaw runtime initialized",
      expect.objectContaining({
        config_root: agentsRoot,
        registered_agents: ["dialog_agent", "execution_plan_reasoning_agent", "skill_agent"],
      }),
    );
  });

  it("routes invocation requests to a repo-local hosted agent and returns a structured result", async () => {
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
      logger,
    });
    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-1",
      agent_name: "dialog_agent",
      input: { text: "deliver package to 3F" },
      caller_subsystem: "BC Ingest Gateway",
      capability: "conversation",
      trace_id: "trace-1",
    });

    expect(result).toMatchObject({
      contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
      request_id: "req-1",
      agent_name: "dialog_agent",
      status: "success",
      result: {
        reply_message: "Acknowledged. Preparing handoff for delivery to 3F.",
        handoff_ready: true,
      },
      metadata: {
        caller_subsystem: "BC Ingest Gateway",
        trace_id: "trace-1",
      },
    });
    expect(logger.info).toHaveBeenCalledWith(
      "openclaw runtime invocation completed",
      expect.objectContaining({
        request_id: "req-1",
        agent_name: "dialog_agent",
        status: "success",
      }),
    );
  });

  it("returns structured errors for disabled, missing, and unsupported-capability agents", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });
    const skillAgent = runtime.registry.get("skill_agent");
    if (!skillAgent) {
      throw new Error("skill_agent must be registered for runtime error coverage");
    }
    skillAgent.config.enabled = false;

    const unavailable = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-2",
      agent_name: "skill_agent",
      input: { query: "x" },
      capability: "retrieval",
    });
    skillAgent.config.enabled = true;
    const unsupported = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-3",
      agent_name: "skill_agent",
      input: { query: "x" },
      capability: "nonexistent_capability",
    });
    const missing = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-4",
      agent_name: "missing_agent",
      input: { query: "x" },
    });

    expect(unavailable).toMatchObject({
      status: "error",
      error: { code: "unavailable" },
    });
    expect(unsupported).toMatchObject({
      status: "error",
      error: { code: "unsupported_capability" },
    });
    expect(missing).toMatchObject({
      status: "error",
      error: { code: "agent_not_found" },
    });
  });

  it("exposes the repo-local agents root as the runtime config root by default", async () => {
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
    };
    const runtime = await initializeOpenClawRuntime({ logger });

    expect(runtime.config_root).toBe(agentsRoot);
    expect(logger.warn).not.toHaveBeenCalled();
  });
});
