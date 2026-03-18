import { describe, expect, it } from "vitest";
import { resolveConfiguredAgentExtraSystemPrompt } from "./extra-system-prompt.js";

describe("resolveConfiguredAgentExtraSystemPrompt", () => {
  it("prefers per-agent extraSystemPrompt over defaults", () => {
    expect(
      resolveConfiguredAgentExtraSystemPrompt({
        agentId: "main",
        cfg: {
          agents: {
            defaults: {
              extraSystemPrompt: "default prompt",
            },
            list: [
              {
                id: "main",
                extraSystemPrompt: "delegate to dialog_agent first",
              },
            ],
          },
        },
      } as never),
    ).toBe("delegate to dialog_agent first");
  });

  it("falls back to defaults when the agent entry has no prompt", () => {
    expect(
      resolveConfiguredAgentExtraSystemPrompt({
        agentId: "main",
        cfg: {
          agents: {
            defaults: {
              extraSystemPrompt: "default prompt",
            },
            list: [
              {
                id: "main",
              },
            ],
          },
        },
      } as never),
    ).toBe("default prompt");
  });

  it("returns undefined when neither default nor per-agent prompt is configured", () => {
    expect(
      resolveConfiguredAgentExtraSystemPrompt({
        agentId: "main",
        cfg: {
          agents: {
            list: [
              {
                id: "main",
              },
            ],
          },
        },
      } as never),
    ).toBeUndefined();
  });
});
