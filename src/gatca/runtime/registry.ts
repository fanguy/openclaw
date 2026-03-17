import type { OpenClawAgentRegistry, OpenClawRegisteredAgent } from "./types.js";

function normalizeAgentName(agentName: string): string {
  return agentName.trim().toLowerCase();
}

export function createOpenClawAgentRegistry(): OpenClawAgentRegistry {
  const agentsByName = new Map<string, OpenClawRegisteredAgent>();

  return {
    register(entry) {
      const normalizedName = normalizeAgentName(entry.config.agent_name);
      if (!normalizedName) {
        throw new Error("OpenClaw runtime agent name is required");
      }
      if (agentsByName.has(normalizedName)) {
        throw new Error(`OpenClaw runtime agent "${normalizedName}" is already registered`);
      }
      agentsByName.set(normalizedName, entry);
    },
    get(agentName) {
      return agentsByName.get(normalizeAgentName(agentName)) ?? null;
    },
    list() {
      return [...agentsByName.values()].toSorted((left, right) =>
        left.config.agent_name.localeCompare(right.config.agent_name),
      );
    },
  };
}
