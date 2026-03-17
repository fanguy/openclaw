import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { OpenClawAgentConfig, OpenClawRuntimeAgent } from "./types.js";

type ExternalAgentModule = {
  createAgent?: (params: {
    config: OpenClawAgentConfig;
  }) => OpenClawRuntimeAgent | Promise<OpenClawRuntimeAgent>;
  agent?: OpenClawRuntimeAgent;
  default?: OpenClawRuntimeAgent;
};

function isRuntimeAgent(value: unknown): value is OpenClawRuntimeAgent {
  return (
    typeof value === "object" &&
    value !== null &&
    "invoke" in value &&
    typeof value.invoke === "function"
  );
}

export function resolveExternalAgentEntry(config: OpenClawAgentConfig): string {
  if (!config.runtime_entry) {
    throw new Error(
      `Agent "${config.agent_name}" is missing "runtime_entry" in ${config.config_path}`,
    );
  }
  if (isAbsolute(config.runtime_entry)) {
    return config.runtime_entry;
  }
  return resolve(dirname(config.config_path), config.runtime_entry);
}

export async function loadExternalOpenClawAgent(
  config: OpenClawAgentConfig,
): Promise<OpenClawRuntimeAgent> {
  const entryPath = resolveExternalAgentEntry(config);
  const module = (await import(pathToFileURL(entryPath).href)) as ExternalAgentModule;

  if (typeof module.createAgent === "function") {
    const created = await module.createAgent({ config });
    if (isRuntimeAgent(created)) {
      return created;
    }
  }

  if (isRuntimeAgent(module.agent)) {
    return module.agent;
  }

  if (isRuntimeAgent(module.default)) {
    return module.default;
  }

  throw new Error(
    `External agent module "${entryPath}" must export createAgent(), agent, or default with an invoke() method`,
  );
}
