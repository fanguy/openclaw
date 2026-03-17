import { initializeOpenClawRuntime, type InitializeOpenClawRuntimeParams } from "./initializer.js";
import { resolveHostedAgentsRoot } from "./runtime-paths.js";
import type { OpenClawRuntime, OpenClawRuntimeAgentType } from "./types.js";

export type HostedOpenClawRuntimeStatusAgent = {
  agent_name: string;
  agent_type: OpenClawRuntimeAgentType;
  enabled: boolean;
  capabilities: string[];
  config_path: string;
  runtime_entry?: string;
};

export type HostedOpenClawRuntimeStatus = {
  status: "ready" | "empty" | "error";
  started_at?: string;
  config_root: string;
  agent_count: number;
  registered_agents: HostedOpenClawRuntimeStatusAgent[];
  error?: {
    message: string;
  };
};

let runtimePromise: Promise<OpenClawRuntime> | null = null;
let lastRuntime: OpenClawRuntime | null = null;

function normalizeError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function buildRuntimeStatus(runtime: OpenClawRuntime): HostedOpenClawRuntimeStatus {
  const registeredAgents = runtime.registry.list().map(({ config }) => ({
    agent_name: config.agent_name,
    agent_type: config.agent_type,
    enabled: config.enabled,
    capabilities: [...config.capabilities],
    config_path: config.config_path,
    runtime_entry: config.runtime_entry,
  }));

  return {
    status: registeredAgents.length > 0 ? "ready" : "empty",
    started_at: runtime.started_at,
    config_root: runtime.config_root,
    agent_count: registeredAgents.length,
    registered_agents: registeredAgents,
  };
}

export async function getHostedOpenClawRuntime(
  params: InitializeOpenClawRuntimeParams = {},
): Promise<OpenClawRuntime> {
  if (!runtimePromise) {
    runtimePromise = initializeOpenClawRuntime(params)
      .then((runtime) => {
        lastRuntime = runtime;
        return runtime;
      })
      .catch((error) => {
        const normalized = normalizeError(error);
        lastRuntime = null;
        runtimePromise = null;
        throw normalized;
      });
  }

  return runtimePromise;
}

export async function getHostedOpenClawRuntimeStatus(
  params: InitializeOpenClawRuntimeParams = {},
): Promise<HostedOpenClawRuntimeStatus> {
  try {
    const runtime = await getHostedOpenClawRuntime(params);
    return buildRuntimeStatus(runtime);
  } catch (error) {
    const normalized = normalizeError(error);
    const configRoot = lastRuntime?.config_root ?? resolveHostedAgentsRoot();

    return {
      status: "error",
      config_root: configRoot,
      agent_count: 0,
      registered_agents: [],
      error: {
        message: normalized.message,
      },
    };
  }
}

export function resetHostedOpenClawRuntimeForTest(): void {
  runtimePromise = null;
  lastRuntime = null;
}
