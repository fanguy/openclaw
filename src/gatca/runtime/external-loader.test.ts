import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadExternalOpenClawAgent,
  resolveExternalAgentEntry,
  type OpenClawAgentConfig,
} from "./index.js";

async function withTempAgentRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openclaw-external-agent-"));
  try {
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

function createConfig(root: string): OpenClawAgentConfig {
  return {
    agent_name: "dialog_agent",
    agent_type: "dialog",
    enabled: true,
    provider: "openai",
    model: "gpt-4.1-mini",
    endpoint: "https://api.openai.com/v1",
    runtime_entry: "../dialog-agent.mjs",
    timeout_seconds: 30,
    retries: 2,
    contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
    capabilities: ["conversation"],
    config_path: join(root, "dialog_agent", "resources", "dialog_agent.yaml"),
  };
}

describe("gatca runtime external agent loader", () => {
  it("resolves runtime entry paths relative to the config file", async () => {
    await withTempAgentRoot(async (root) => {
      const config = createConfig(root);

      expect(resolveExternalAgentEntry(config)).toBe(
        join(root, "dialog_agent", "dialog-agent.mjs"),
      );
    });
  });

  it("loads an external agent module via createAgent()", async () => {
    await withTempAgentRoot(async (root) => {
      const resourceDir = join(root, "dialog_agent", "resources");
      await mkdir(resourceDir, { recursive: true });
      await writeFile(
        join(root, "dialog_agent", "dialog-agent.mjs"),
        `
export function createAgent({ config }) {
  return {
    async invoke({ request }) {
      return {
        handled_by: config.agent_name,
        text: request.input.text,
      };
    },
  };
}
        `,
      );

      const agent = await loadExternalOpenClawAgent(createConfig(root));
      const result = await agent.invoke({
        config: createConfig(root),
        request: {
          contract_version: "OC_AGENT_INVOKE_REQUEST_V1",
          request_id: "req-1",
          agent_name: "dialog_agent",
          input: { text: "hello" },
        },
      });

      expect(result).toEqual({
        handled_by: "dialog_agent",
        text: "hello",
      });
    });
  });
});
