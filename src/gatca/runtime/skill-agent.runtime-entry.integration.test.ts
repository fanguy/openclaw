import { describe, expect, it } from "vitest";
import {
  initializeOpenClawRuntime,
  loadExternalOpenClawAgent,
  loadOpenClawAgentConfig,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
} from "./index.js";
import { resolveHostedAgentManifestPath } from "./runtime-paths.js";

const SKILL_AGENT_CONFIG_PATH = resolveHostedAgentManifestPath("skill_agent");

describe("gatca skill agent host runtime integration", () => {
  it("loads the real skill agent YAML from the repo-local agents root", async () => {
    const config = await loadOpenClawAgentConfig(SKILL_AGENT_CONFIG_PATH);

    expect(config).toMatchObject({
      agent_name: "skill_agent",
      agent_type: "execution_support",
      runtime_entry: "../runtime_entry.mjs",
    });
  });

  it("finds and imports the real skill runtime_entry.mjs", async () => {
    const config = await loadOpenClawAgentConfig(SKILL_AGENT_CONFIG_PATH);
    const agent = await loadExternalOpenClawAgent(config);
    const payload = await agent.invoke({
      config,
      request: {
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-skill-import",
        agent_name: "skill_agent",
        capability: "notification",
        input: {
          action: "send_notification",
          parameters: {
            channel: "console",
            message: "medication reminder",
          },
        },
      },
    });

    expect(payload).toMatchObject({
      action: "send_notification",
      capability: "notification",
      execution_status: "completed",
      output: {
        delivered: true,
        channel: "console",
        message: "medication reminder",
      },
      governance_flags: [],
    });
  });

  it("registers and routes skill_agent through the host runtime", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    expect(runtime.registry.get("skill_agent")?.config.agent_name).toBe("skill_agent");

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-skill-route",
      agent_name: "skill_agent",
      capability: "notification",
      caller_subsystem: "BC Planner",
      trace_id: "trace-skill-100",
      input: {
        action: "send_notification",
        parameters: {
          channel: "console",
          message: "arrived at ward station",
        },
      },
    });

    expect(result).toMatchObject({
      contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
      request_id: "req-skill-route",
      agent_name: "skill_agent",
      status: "success",
      metadata: {
        caller_subsystem: "BC Planner",
        trace_id: "trace-skill-100",
      },
      result: {
        action: "send_notification",
        capability: "notification",
        execution_status: "completed",
        output: {
          delivered: true,
          channel: "console",
          message: "arrived at ward station",
        },
        governance_flags: [],
      },
    });
  });

  it("returns an OC_AGENT_INVOKE_RESULT_V1-compatible structured result for skill invocations", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-skill-contract",
      agent_name: "skill_agent",
      capability: "retrieval",
      input: {
        action: "weather_lookup",
        parameters: {
          location: "Taipei",
        },
      },
    });

    expect(result.contract_version).toBe(OC_AGENT_INVOKE_RESULT_VERSION);
    expect(result.status).toBe("success");
    expect(result.error).toBeUndefined();
    expect(result.result).toEqual(
      expect.objectContaining({
        action: "weather_lookup",
        capability: "retrieval",
        execution_status: "completed",
        output: expect.objectContaining({
          location: "Taipei",
          temperature_c: expect.any(Number),
          condition: expect.any(String),
        }),
        governance_flags: expect.any(Array),
      }),
    );
    expect(result.metadata).toEqual(
      expect.objectContaining({
        timestamp: expect.any(String),
        latency_ms: expect.any(Number),
      }),
    );
  });
});
