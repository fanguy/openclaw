import { describe, expect, it } from "vitest";
import { AgentsSchema } from "./zod-schema.agents.js";

describe("AgentsSchema extraSystemPrompt", () => {
  it("accepts extraSystemPrompt on defaults and agent entries", () => {
    const parsed = AgentsSchema.parse({
      defaults: {
        extraSystemPrompt: "Default main-agent instructions.",
      },
      list: [
        {
          id: "main",
          default: true,
          extraSystemPrompt: "Delegate operational requests to dialog_agent first.",
          subagents: {
            allowAgents: ["dialog_agent"],
          },
        },
        {
          id: "dialog_agent",
        },
      ],
    });

    expect(parsed?.defaults?.extraSystemPrompt).toBe("Default main-agent instructions.");
    expect(parsed?.list?.[0]?.extraSystemPrompt).toContain("dialog_agent");
    expect(parsed?.list?.[0]?.subagents?.allowAgents).toEqual(["dialog_agent"]);
  });
});
