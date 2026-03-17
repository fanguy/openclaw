import {
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  type OpenClawAgentRegistry,
  type OpenClawInvokeRequest,
  type OpenClawInvokeResult,
  type OpenClawRuntimeErrorCode,
  type OpenClawRuntimeLogger,
} from "./types.js";

type CreateOpenClawInvocationRouterParams = {
  registry: OpenClawAgentRegistry;
  logger?: OpenClawRuntimeLogger;
  now?: () => Date;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDialogFlag(
  payload: Record<string, unknown> | null,
  key: "clarification_required" | "handoff_ready",
): boolean | undefined {
  const value = payload?.[key];
  return typeof value === "boolean" ? value : undefined;
}

function createResult(params: {
  request: Pick<
    OpenClawInvokeRequest,
    "request_id" | "agent_name" | "caller_subsystem" | "conversation_id" | "trace_id" | "task_id"
  >;
  timestamp: string;
  latencyMs: number;
  status: "success" | "error";
  result: Record<string, unknown> | null;
  error?: { code: OpenClawRuntimeErrorCode; message: string };
}): OpenClawInvokeResult {
  return {
    contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
    request_id: params.request.request_id,
    agent_name: params.request.agent_name,
    status: params.status,
    result: params.result,
    error: params.error,
    metadata: {
      timestamp: params.timestamp,
      latency_ms: params.latencyMs,
      caller_subsystem: params.request.caller_subsystem,
      conversation_id: params.request.conversation_id,
      trace_id: params.request.trace_id,
      task_id: params.request.task_id,
    },
  };
}

function validateRequest(request: OpenClawInvokeRequest): string | null {
  if (request.contract_version !== OC_AGENT_INVOKE_REQUEST_VERSION) {
    return "Unsupported contract version";
  }
  if (!request.request_id.trim()) {
    return '"request_id" is required';
  }
  if (!request.agent_name.trim()) {
    return '"agent_name" is required';
  }
  if (!isRecord(request.input)) {
    return '"input" must be an object';
  }
  return null;
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) {
    return promise;
  }
  return await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Invocation timed out"));
    }, timeoutMs);

    void promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export function createOpenClawInvocationRouter(params: CreateOpenClawInvocationRouterParams) {
  const logger = params.logger ?? {};
  const now = params.now ?? (() => new Date());

  return {
    async route(request: OpenClawInvokeRequest): Promise<OpenClawInvokeResult> {
      const startedAt = now();
      logger.info?.("openclaw runtime invocation received", {
        request_id: request.request_id,
        agent_name: request.agent_name,
        caller_subsystem: request.caller_subsystem,
        conversation_id: request.conversation_id,
      });

      const validationError = validateRequest(request);
      if (validationError) {
        const finishedAt = now();
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "error",
          result: null,
          error: {
            code: "invalid_request",
            message: validationError,
          },
        });
        logger.warn?.("openclaw runtime invocation rejected", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          status: result.status,
          error_code: result.error?.code,
        });
        return result;
      }

      const registeredAgent = params.registry.get(request.agent_name);
      if (!registeredAgent) {
        const finishedAt = now();
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "error",
          result: null,
          error: {
            code: "agent_not_found",
            message: `Agent "${request.agent_name}" is not registered`,
          },
        });
        logger.warn?.("openclaw runtime invocation failed", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          status: result.status,
          error_code: result.error?.code,
        });
        return result;
      }

      if (!registeredAgent.config.enabled) {
        const finishedAt = now();
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "error",
          result: null,
          error: {
            code: "unavailable",
            message: `Agent "${request.agent_name}" is disabled`,
          },
        });
        logger.warn?.("openclaw runtime invocation blocked", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          status: result.status,
          error_code: result.error?.code,
        });
        return result;
      }

      if (request.capability && !registeredAgent.config.capabilities.includes(request.capability)) {
        const finishedAt = now();
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "error",
          result: null,
          error: {
            code: "unsupported_capability",
            message: `Agent "${request.agent_name}" does not support capability "${request.capability}"`,
          },
        });
        logger.warn?.("openclaw runtime invocation blocked", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          status: result.status,
          error_code: result.error?.code,
        });
        return result;
      }

      const timeoutMs = request.timeout_ms ?? registeredAgent.config.timeout_seconds * 1000;

      try {
        const payload = await runWithTimeout(
          registeredAgent.agent.invoke({
            config: registeredAgent.config,
            request,
          }),
          timeoutMs,
        );
        const finishedAt = now();
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "success",
          result: payload,
        });
        logger.info?.("openclaw runtime invocation completed", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          conversation_id: request.conversation_id,
          status: result.status,
          latency_ms: result.metadata.latency_ms,
          clarification_required: readDialogFlag(result.result, "clarification_required"),
          handoff_ready: readDialogFlag(result.result, "handoff_ready"),
        });
        return result;
      } catch (error) {
        const finishedAt = now();
        const isTimeout = error instanceof Error && error.message === "Invocation timed out";
        const result = createResult({
          request,
          timestamp: finishedAt.toISOString(),
          latencyMs: finishedAt.getTime() - startedAt.getTime(),
          status: "error",
          result: null,
          error: {
            code: isTimeout ? "timeout" : "execution_error",
            message: error instanceof Error ? error.message : "Agent invocation failed",
          },
        });
        logger.error?.("openclaw runtime invocation errored", {
          request_id: request.request_id,
          agent_name: request.agent_name,
          conversation_id: request.conversation_id,
          status: result.status,
          error_code: result.error?.code,
        });
        return result;
      }
    },
  };
}
