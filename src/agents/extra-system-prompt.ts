import type { OpenClawConfig } from "../config/config.js";

export function resolveConfiguredAgentExtraSystemPrompt(params: {
  cfg?: OpenClawConfig;
  agentId?: string | null;
}): string | undefined {
  const agentId = params.agentId?.trim();
  const configured =
    (agentId
      ? params.cfg?.agents?.list?.find((entry) => entry.id === agentId)?.extraSystemPrompt?.trim()
      : undefined) ||
    params.cfg?.agents?.defaults?.extraSystemPrompt?.trim() ||
    "";
  return configured || undefined;
}
