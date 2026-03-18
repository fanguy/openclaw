import {
  BC_INGEST_REQUEST_VERSION,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  OC_DIALOG_AGENT_HANDOFF_VERSION,
} from "./interface-boundary.js";
export {
  BC_INGEST_REQUEST_VERSION,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  OC_DIALOG_AGENT_HANDOFF_VERSION,
} from "./interface-boundary.js";

export const OPENCLAW_RUNTIME_AGENT_TYPES = ["dialog", "reasoning", "execution_support"] as const;

export const OPENCLAW_RUNTIME_ERROR_CODES = [
  "agent_not_found",
  "invalid_request",
  "execution_error",
  "timeout",
  "unavailable",
  "unsupported_capability",
] as const;

export type OpenClawRuntimeAgentType = (typeof OPENCLAW_RUNTIME_AGENT_TYPES)[number];
export type OpenClawRuntimeErrorCode = (typeof OPENCLAW_RUNTIME_ERROR_CODES)[number];

export type OpenClawRuntimeLogger = {
  info?: (message: string, fields?: Record<string, unknown>) => void;
  warn?: (message: string, fields?: Record<string, unknown>) => void;
  error?: (message: string, fields?: Record<string, unknown>) => void;
};

export type OpenClawAgentConfig = {
  agent_name: string;
  agent_type: OpenClawRuntimeAgentType;
  enabled: boolean;
  provider: string;
  model: string;
  endpoint?: string;
  runtime_entry?: string;
  timeout_seconds: number;
  retries: number;
  contracts: string[];
  capabilities: string[];
  config_path: string;
};

export type OpenClawInvokeRequest = {
  contract_version: typeof OC_AGENT_INVOKE_REQUEST_VERSION;
  request_id: string;
  agent_name: string;
  input: Record<string, unknown>;
  caller_subsystem?: string;
  capability?: string;
  conversation_id?: string;
  trace_id?: string;
  task_id?: string;
  timeout_ms?: number;
  metadata?: Record<string, unknown>;
};

export type OpenClawInvokeResult = {
  contract_version: typeof OC_AGENT_INVOKE_RESULT_VERSION;
  request_id: string;
  agent_name: string;
  status: "success" | "error";
  result: Record<string, unknown> | null;
  error?: {
    code: OpenClawRuntimeErrorCode;
    message: string;
  };
  metadata: {
    timestamp: string;
    latency_ms: number;
    caller_subsystem?: string;
    conversation_id?: string;
    trace_id?: string;
    task_id?: string;
  };
};

export type OpenClawDialogHandoffPayload = {
  contract_version: typeof OC_DIALOG_AGENT_HANDOFF_VERSION;
  target_contract: typeof BC_INGEST_REQUEST_VERSION;
  identity_id: string;
  conversation_id?: string;
  trace_id?: string;
  channel?: string;
  user_input?: string;
  session_context?: Record<string, unknown>;
  intent: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  context?: Record<string, unknown>;
};

export type OpenClawDialogStructuredResult = {
  reply_message: string;
  clarification_required: boolean;
  parsed_intent: Record<string, unknown>;
  extracted_entities: Record<string, unknown>;
  handoff_ready: boolean;
  handoff_payload: OpenClawDialogHandoffPayload | null;
  intent?: Record<string, unknown>;
  bridge_dispatch?: {
    status: "disabled" | "success" | "error";
    endpoint?: string;
    http_status?: number;
    response_body?: unknown;
    error?: string;
  };
};

export type OpenClawRuntimeAgentContext = {
  config: OpenClawAgentConfig;
  request: OpenClawInvokeRequest;
};

export interface OpenClawRuntimeAgent {
  invoke(context: OpenClawRuntimeAgentContext): Promise<Record<string, unknown>>;
}

export type OpenClawRegisteredAgent = {
  config: OpenClawAgentConfig;
  agent: OpenClawRuntimeAgent;
};

export type OpenClawRuntime = {
  started_at: string;
  config_root: string;
  registry: OpenClawAgentRegistry;
  router: OpenClawInvocationRouter;
  agent_configs: OpenClawAgentConfig[];
  invoke: (request: OpenClawInvokeRequest) => Promise<OpenClawInvokeResult>;
};

export interface OpenClawAgentRegistry {
  register(entry: OpenClawRegisteredAgent): void;
  get(agentName: string): OpenClawRegisteredAgent | null;
  list(): OpenClawRegisteredAgent[];
}

export interface OpenClawInvocationRouter {
  route(request: OpenClawInvokeRequest): Promise<OpenClawInvokeResult>;
}
