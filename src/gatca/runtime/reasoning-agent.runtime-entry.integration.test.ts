import { describe, expect, it } from "vitest";
import {
  initializeOpenClawRuntime,
  loadExternalOpenClawAgent,
  loadOpenClawAgentConfig,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
} from "./index.js";
import { resolveHostedAgentManifestPath } from "./runtime-paths.js";

const REASONING_AGENT_CONFIG_PATH = resolveHostedAgentManifestPath(
  "execution_plan_reasoning_agent",
);

describe("gatca reasoning agent host runtime integration", () => {
  it("loads the real reasoning agent YAML from the repo-local agents root", async () => {
    const config = await loadOpenClawAgentConfig(REASONING_AGENT_CONFIG_PATH);

    expect(config).toMatchObject({
      agent_name: "execution_plan_reasoning_agent",
      agent_type: "reasoning",
      runtime_entry: "../runtime_entry.mjs",
    });
  });

  it("finds and imports the real reasoning runtime_entry.mjs", async () => {
    const config = await loadOpenClawAgentConfig(REASONING_AGENT_CONFIG_PATH);
    const agent = await loadExternalOpenClawAgent(config);
    const payload = await agent.invoke({
      config,
      request: {
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-reasoning-import",
        agent_name: "execution_plan_reasoning_agent",
        input: {
          goal: "deliver package to ward 3",
          context: {},
        },
      },
    });

    expect(payload).toMatchObject({
      interpreted_goal: "deliver package to ward 3",
      proposed_plan: expect.stringContaining("deliver package to ward 3"),
    });
  });

  it("registers and routes execution_plan_reasoning_agent through the host runtime", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    expect(runtime.registry.get("execution_plan_reasoning_agent")?.config.agent_name).toBe(
      "execution_plan_reasoning_agent",
    );

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-reasoning-route",
      agent_name: "execution_plan_reasoning_agent",
      capability: "plan_suggestion",
      caller_subsystem: "BC Planner",
      trace_id: "trace-plan-100",
      input: {
        goal: "deliver package to room 301",
        context: {
          constraints: ["must verify nurse station clearance"],
          semantic_core: {
            location: {
              location_id: "room_301",
            },
            patient: {
              label: "patient",
            },
          },
          external_capability_required: true,
        },
      },
    });

    expect(result).toMatchObject({
      contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
      request_id: "req-reasoning-route",
      agent_name: "execution_plan_reasoning_agent",
      status: "success",
      metadata: {
        caller_subsystem: "BC Planner",
        trace_id: "trace-plan-100",
      },
      result: {
        interpreted_goal: "deliver package to room 301",
        proposed_plan: expect.stringContaining("deliver package to room 301"),
        ordered_steps: expect.any(Array),
        suggested_tools: expect.arrayContaining([
          "check_policy",
          "lookup_map",
          "consult_skill_agent",
        ]),
        risk_flags: expect.any(Array),
      },
    });
  });

  it("returns an OC_AGENT_INVOKE_RESULT_V1-compatible structured result for reasoning invocations", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-reasoning-contract",
      agent_name: "execution_plan_reasoning_agent",
      input: {
        goal: "inspect medication delivery prerequisites",
        context: {
          requires_cc_review: true,
        },
      },
    });

    expect(result.contract_version).toBe(OC_AGENT_INVOKE_RESULT_VERSION);
    expect(result.status).toBe("success");
    expect(result.error).toBeUndefined();
    expect(result.result).toEqual(
      expect.objectContaining({
        interpreted_goal: "inspect medication delivery prerequisites",
        proposed_plan: expect.any(String),
        ordered_steps: expect.any(Array),
        suggested_tools: expect.any(Array),
        risk_flags: expect.arrayContaining(["governance_review_required"]),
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
