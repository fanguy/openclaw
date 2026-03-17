export const OC_AGENT_INVOKE_REQUEST_VERSION = "OC_AGENT_INVOKE_REQUEST_V1";
export const OC_AGENT_INVOKE_RESULT_VERSION = "OC_AGENT_INVOKE_RESULT_V1";
export const OC_DIALOG_AGENT_HANDOFF_VERSION = "OC_DIALOG_AGENT_HANDOFF_V1";
export const BC_INGEST_REQUEST_VERSION = "BC_INGEST_REQUEST_V1";

export const OPENCLAW_RUNTIME_ENDPOINT_PORT = 18789;
export const OPENCLAW_RUNTIME_ENDPOINT_BASE_URL = `http://runtime-host:${OPENCLAW_RUNTIME_ENDPOINT_PORT}`;
export const OPENCLAW_RUNTIME_HEALTHCHECK_PATH = "/healthz";
export const OPENCLAW_RUNTIME_STATUS_PATH = "/__openclaw/gatca-runtime-status.json";

export const GATCA_ROBOT_COMMAND_VERSION = "GATCA_ROBOT_COMMAND_V1";
export const GATCA_ROBOT_TELEMETRY_VERSION = "GATCA_ROBOT_TELEMETRY_V1";

export const GATCA_ROBOT_MQTT_TOPICS = {
  command: "gatca/robot/command",
  telemetry: "gatca/robot/telemetry",
  state: "gatca/robot/state",
} as const;

export type OpenClawRobotCommandPayload = {
  contract_version: typeof GATCA_ROBOT_COMMAND_VERSION;
  robot_id: string;
  command_id: string;
  command_name: string;
  issued_at: string;
  parameters: Record<string, unknown>;
  trace_id?: string;
  conversation_id?: string;
};

export type OpenClawRobotTelemetryPayload = {
  contract_version: typeof GATCA_ROBOT_TELEMETRY_VERSION;
  robot_id: string;
  telemetry_id: string;
  emitted_at: string;
  status: "idle" | "running" | "blocked" | "error";
  position?: {
    x: number;
    y: number;
    heading_deg?: number;
  };
  metrics: Record<string, unknown>;
  trace_id?: string;
  conversation_id?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function resolveFrozenRuntimeEndpoint(host = "runtime-host"): string {
  return `http://${host}:${OPENCLAW_RUNTIME_ENDPOINT_PORT}`;
}

export function isOpenClawRobotCommandPayload(
  value: unknown,
): value is OpenClawRobotCommandPayload {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value.contract_version === GATCA_ROBOT_COMMAND_VERSION &&
    isNonEmptyString(value.robot_id) &&
    isNonEmptyString(value.command_id) &&
    isNonEmptyString(value.command_name) &&
    isNonEmptyString(value.issued_at) &&
    isRecord(value.parameters)
  );
}

export function isOpenClawRobotTelemetryPayload(
  value: unknown,
): value is OpenClawRobotTelemetryPayload {
  if (!isRecord(value)) {
    return false;
  }
  const position = value.position;
  const positionOk =
    position === undefined ||
    (isRecord(position) &&
      typeof position.x === "number" &&
      typeof position.y === "number" &&
      (position.heading_deg === undefined || typeof position.heading_deg === "number"));

  return (
    value.contract_version === GATCA_ROBOT_TELEMETRY_VERSION &&
    isNonEmptyString(value.robot_id) &&
    isNonEmptyString(value.telemetry_id) &&
    isNonEmptyString(value.emitted_at) &&
    (value.status === "idle" ||
      value.status === "running" ||
      value.status === "blocked" ||
      value.status === "error") &&
    isRecord(value.metrics) &&
    positionOk
  );
}
