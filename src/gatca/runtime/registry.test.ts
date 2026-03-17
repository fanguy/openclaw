import { describe, expect, it, vi } from "vitest";
import { createOpenClawAgentRegistry } from "./registry.js";
import type { OpenClawAgentConfig, OpenClawRuntimeAgent } from "./types.js";

function createConfig(agentName: string): OpenClawAgentConfig {
  return {
    agent_name: agentName,
    agent_type: "dialog",
    enabled: true,
    provider: "openai",
    model: "gpt-4.1-mini",
    endpoint: "https://api.openai.com/v1",
    timeout_seconds: 30,
    retries: 2,
    contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
    capabilities: ["conversation"],
    config_path: `/tmp/${agentName}.yaml`,
  };
}

function createAgent(): OpenClawRuntimeAgent {
  return {
    invoke: vi.fn(async () => ({ ok: true })),
  };
}

describe("gatca runtime agent registry", () => {
  it("registers and resolves agents by name", () => {
    const registry = createOpenClawAgentRegistry();
    const config = createConfig("dialog_agent");
    const agent = createAgent();

    registry.register({ config, agent });

    expect(registry.get("dialog_agent")).toEqual({ config, agent });
  });

  it("normalizes names during lookup", () => {
    const registry = createOpenClawAgentRegistry();
    registry.register({ config: createConfig("dialog_agent"), agent: createAgent() });

    expect(registry.get("DIALOG_AGENT")?.config.agent_name).toBe("dialog_agent");
  });

  it("rejects duplicate registrations", () => {
    const registry = createOpenClawAgentRegistry();
    registry.register({ config: createConfig("dialog_agent"), agent: createAgent() });

    expect(() =>
      registry.register({ config: createConfig("dialog_agent"), agent: createAgent() }),
    ).toThrow(/already registered/i);
  });
});
