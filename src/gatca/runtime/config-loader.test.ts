import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadOpenClawAgentConfigs,
  parseOpenClawAgentConfig,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
} from "./index.js";

async function withTempConfigDir(run: (configRoot: string) => Promise<void>): Promise<void> {
  const tempRoot = await mkdtemp(join(tmpdir(), "openclaw-gatca-runtime-"));
  try {
    await run(tempRoot);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

describe("gatca runtime config loader", () => {
  it("parses a valid YAML agent config", () => {
    const config = parseOpenClawAgentConfig(
      `
agent_name: dialog_agent
agent_type: dialog
enabled: true
provider: openai
model: gpt-4.1-mini
endpoint: https://api.openai.com/v1
runtime_entry: ../dialog-agent.mjs
timeout_seconds: 30
retries: 2
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
  - ${OC_AGENT_INVOKE_RESULT_VERSION}
capabilities:
  - conversation
  - clarification
      `,
      "/tmp/dialog_agent.yaml",
    );

    expect(config.agent_name).toBe("dialog_agent");
    expect(config.agent_type).toBe("dialog");
    expect(config.capabilities).toEqual(["conversation", "clarification"]);
  });

  it("accepts reasoning agent configuration", () => {
    const config = parseOpenClawAgentConfig(
      `
agent_name: execution_plan_reasoning_agent
agent_type: reasoning
enabled: true
provider: openai
model: gpt-4.1-mini
runtime_entry: ../runtime_entry.mjs
timeout_seconds: 30
retries: 2
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
  - ${OC_AGENT_INVOKE_RESULT_VERSION}
capabilities:
  - plan_suggestion
  - step_reasoning
  - dependency_analysis
      `,
      "/tmp/execution_plan_reasoning_agent.yaml",
    );

    expect(config.agent_name).toBe("execution_plan_reasoning_agent");
    expect(config.agent_type).toBe("reasoning");
    expect(config.capabilities).toEqual([
      "plan_suggestion",
      "step_reasoning",
      "dependency_analysis",
    ]);
  });

  it("accepts execution support agent configuration", () => {
    const config = parseOpenClawAgentConfig(
      `
agent_name: skill_agent
agent_type: execution_support
enabled: true
provider: openai
model: gpt-4.1-mini
runtime_entry: ../runtime_entry.mjs
timeout_seconds: 30
retries: 2
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
  - ${OC_AGENT_INVOKE_RESULT_VERSION}
capabilities:
  - retrieval
  - external_api
  - notification
      `,
      "/tmp/skill_agent.yaml",
    );

    expect(config.agent_name).toBe("skill_agent");
    expect(config.agent_type).toBe("execution_support");
    expect(config.capabilities).toEqual(["retrieval", "external_api", "notification"]);
  });

  it("loads YAML configs from nested resource directories", async () => {
    await withTempConfigDir(async (configRoot) => {
      const dialogDir = join(configRoot, "dialog_agent", "resources");
      const skillDir = join(configRoot, "skill_agent", "resources");
      await mkdir(dialogDir, { recursive: true });
      await mkdir(skillDir, { recursive: true });

      await writeFile(
        join(dialogDir, "dialog_agent.yaml"),
        `
agent_name: dialog_agent
agent_type: dialog
enabled: true
provider: openai
model: gpt-4.1-mini
runtime_entry: ../dialog-agent.mjs
timeout_seconds: 30
retries: 1
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
  - ${OC_AGENT_INVOKE_RESULT_VERSION}
capabilities:
  - conversation
        `,
      );
      await writeFile(
        join(skillDir, "skill_agent.yaml"),
        `
agent_name: skill_agent
agent_type: execution_support
enabled: true
provider: openai
model: gpt-4.1-mini
runtime_entry: ../skill-agent.mjs
timeout_seconds: 45
retries: 3
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
  - ${OC_AGENT_INVOKE_RESULT_VERSION}
capabilities:
  - retrieval
        `,
      );

      const configs = await loadOpenClawAgentConfigs(configRoot);

      expect(configs.map((config) => config.agent_name)).toEqual(["dialog_agent", "skill_agent"]);
      expect(configs[0]?.config_path).toContain("dialog_agent.yaml");
      expect(configs[0]?.runtime_entry).toBe("../dialog-agent.mjs");
      expect(configs[1]?.config_path).toContain("skill_agent.yaml");
    });
  });

  it("rejects configs that do not declare the required contracts", () => {
    expect(() =>
      parseOpenClawAgentConfig(
        `
agent_name: dialog_agent
agent_type: dialog
enabled: true
provider: openai
model: gpt-4.1-mini
runtime_entry: ../dialog-agent.mjs
timeout_seconds: 30
retries: 2
contracts:
  - ${OC_AGENT_INVOKE_REQUEST_VERSION}
capabilities:
  - conversation
        `,
        "/tmp/invalid.yaml",
      ),
    ).toThrow(/missing required contract/i);
  });
});
