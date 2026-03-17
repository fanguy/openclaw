import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const runtimeDir = dirname(fileURLToPath(import.meta.url));

function resolvePackageRoot(startDir: string): string {
  let current = startDir;
  for (;;) {
    if (existsSync(join(current, "package.json"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return startDir;
    }
    current = parent;
  }
}

export function resolveDefaultOpenClawRepoRoot(): string {
  return resolvePackageRoot(runtimeDir);
}

export function resolveHostedAgentsRoot(): string {
  return resolve(resolveDefaultOpenClawRepoRoot(), "agents");
}

export function resolveHostedAgentRoot(agentName: string): string {
  return resolve(resolveHostedAgentsRoot(), agentName.trim());
}

export function resolveHostedAgentResourcesRoot(agentName: string): string {
  return resolve(resolveHostedAgentRoot(agentName), "resources");
}

export function resolveHostedAgentManifestPath(agentName: string): string {
  const normalizedAgentName = agentName.trim();
  return resolve(
    resolveHostedAgentResourcesRoot(normalizedAgentName),
    `${normalizedAgentName}.yaml`,
  );
}
