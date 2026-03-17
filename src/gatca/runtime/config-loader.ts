import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import {
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  OPENCLAW_RUNTIME_AGENT_TYPES,
  type OpenClawAgentConfig,
  type OpenClawRuntimeAgentType,
} from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function expectString(value: unknown, field: string, configPath: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Invalid agent config at ${configPath}: "${field}" must be a non-empty string`);
  }
  return value.trim();
}

function expectStringArray(value: unknown, field: string, configPath: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new Error(`Invalid agent config at ${configPath}: "${field}" must be a string array`);
  }
  return value.map((item) => item.trim());
}

function expectInteger(value: unknown, field: string, configPath: string, minimum = 0): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) {
    throw new Error(
      `Invalid agent config at ${configPath}: "${field}" must be an integer >= ${minimum}`,
    );
  }
  return value;
}

function expectAgentType(value: unknown, configPath: string): OpenClawRuntimeAgentType {
  const agentType = expectString(value, "agent_type", configPath);
  if (!OPENCLAW_RUNTIME_AGENT_TYPES.includes(agentType as OpenClawRuntimeAgentType)) {
    throw new Error(
      `Invalid agent config at ${configPath}: "agent_type" must be one of ${OPENCLAW_RUNTIME_AGENT_TYPES.join(", ")}`,
    );
  }
  return agentType as OpenClawRuntimeAgentType;
}

export function parseOpenClawAgentConfig(raw: string, configPath: string): OpenClawAgentConfig {
  const parsed = parse(raw);
  if (!isRecord(parsed)) {
    throw new Error(`Invalid agent config at ${configPath}: YAML document must be an object`);
  }

  const contracts = expectStringArray(parsed.contracts, "contracts", configPath);
  const requiredContracts = new Set([
    OC_AGENT_INVOKE_REQUEST_VERSION,
    OC_AGENT_INVOKE_RESULT_VERSION,
  ]);
  for (const contract of requiredContracts) {
    if (!contracts.includes(contract)) {
      throw new Error(
        `Invalid agent config at ${configPath}: missing required contract "${contract}"`,
      );
    }
  }

  const endpoint =
    parsed.endpoint === undefined
      ? undefined
      : expectString(parsed.endpoint, "endpoint", configPath);
  const runtimeEntry =
    parsed.runtime_entry === undefined
      ? undefined
      : expectString(parsed.runtime_entry, "runtime_entry", configPath);

  return {
    agent_name: expectString(parsed.agent_name, "agent_name", configPath),
    agent_type: expectAgentType(parsed.agent_type, configPath),
    enabled: parsed.enabled === undefined ? true : Boolean(parsed.enabled),
    provider: expectString(parsed.provider, "provider", configPath),
    model: expectString(parsed.model, "model", configPath),
    endpoint,
    runtime_entry: runtimeEntry,
    timeout_seconds: expectInteger(parsed.timeout_seconds, "timeout_seconds", configPath, 1),
    retries: expectInteger(parsed.retries, "retries", configPath, 0),
    contracts,
    capabilities: expectStringArray(parsed.capabilities, "capabilities", configPath),
    config_path: configPath,
  };
}

async function collectYamlFiles(rootDir: string): Promise<string[]> {
  const entries = await readdir(rootDir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = join(rootDir, entry.name);
      if (entry.isDirectory()) {
        return collectYamlFiles(entryPath);
      }
      if (entry.isFile() && (entry.name.endsWith(".yaml") || entry.name.endsWith(".yml"))) {
        return [entryPath];
      }
      return [];
    }),
  );
  return files.flat().toSorted();
}

export async function loadOpenClawAgentConfig(configPath: string): Promise<OpenClawAgentConfig> {
  const raw = await readFile(configPath, "utf8");
  return parseOpenClawAgentConfig(raw, configPath);
}

export async function loadOpenClawAgentConfigs(configRoot: string): Promise<OpenClawAgentConfig[]> {
  const resolvedRoot = resolve(configRoot);
  const configPaths = await collectYamlFiles(resolvedRoot);
  const configs = await Promise.all(
    configPaths.map((configPath) => loadOpenClawAgentConfig(configPath)),
  );
  configs.sort((left, right) => left.agent_name.localeCompare(right.agent_name));
  return configs;
}
