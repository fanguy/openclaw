import { resolve } from "node:path";
import { applyOpenClawRuntimeBuiltins } from "./builtins.js";
import { loadOpenClawAgentConfigs } from "./config-loader.js";
import { loadExternalOpenClawAgent } from "./external-loader.js";
import { createOpenClawAgentRegistry } from "./registry.js";
import { createOpenClawInvocationRouter } from "./router.js";
import { resolveHostedAgentsRoot } from "./runtime-paths.js";
import type {
  OpenClawAgentConfig,
  OpenClawRuntime,
  OpenClawRuntimeAgent,
  OpenClawRuntimeLogger,
} from "./types.js";

export type InitializeOpenClawRuntimeParams = {
  allow_missing_agents_root?: boolean;
  logger?: OpenClawRuntimeLogger;
  loadAgent?: (config: OpenClawAgentConfig) => Promise<OpenClawRuntimeAgent> | OpenClawRuntimeAgent;
};

export async function initializeOpenClawRuntime(
  params: InitializeOpenClawRuntimeParams = {},
): Promise<OpenClawRuntime> {
  const agentsRoot = resolve(resolveHostedAgentsRoot());
  const allowMissingAgentsRoot = params.allow_missing_agents_root ?? true;
  const logger = params.logger ?? {};
  const loadAgent = params.loadAgent ?? loadExternalOpenClawAgent;
  const agentConfigs = await loadAgentConfigs({
    agentsRoot,
    allowMissingAgentsRoot,
    logger,
  });
  const registry = createOpenClawAgentRegistry();

  for (const config of agentConfigs) {
    const loadedAgent = await loadAgent(config);
    registry.register({
      config,
      agent: applyOpenClawRuntimeBuiltins({
        config,
        agent: loadedAgent,
        logger,
      }),
    });
  }

  const router = createOpenClawInvocationRouter({
    registry,
    logger,
  });
  const startedAt = new Date().toISOString();

  logger.info?.("openclaw runtime initialized", {
    config_root: agentsRoot,
    registered_agents: registry.list().map((entry) => entry.config.agent_name),
  });

  return {
    started_at: startedAt,
    config_root: agentsRoot,
    registry,
    router,
    agent_configs: agentConfigs,
    invoke: (request) => router.route(request),
  };
}

async function loadAgentConfigs(params: {
  agentsRoot: string;
  allowMissingAgentsRoot: boolean;
  logger: OpenClawRuntimeLogger;
}): Promise<OpenClawAgentConfig[]> {
  try {
    return await loadOpenClawAgentConfigs(params.agentsRoot);
  } catch (error) {
    if (
      params.allowMissingAgentsRoot &&
      error instanceof Error &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      params.logger.warn?.("openclaw runtime agents root missing", {
        config_root: params.agentsRoot,
      });
      return [];
    }
    throw error;
  }
}
