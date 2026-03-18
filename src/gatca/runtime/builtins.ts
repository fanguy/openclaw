import {
  createEnvOpenClawDialogHandoffDispatcher,
  type OpenClawDialogHandoffDispatcher,
} from "./handoff-dispatcher.js";
import {
  BC_INGEST_REQUEST_VERSION,
  OC_DIALOG_AGENT_HANDOFF_VERSION,
} from "./interface-boundary.js";
import type {
  OpenClawAgentConfig,
  OpenClawDialogHandoffPayload,
  OpenClawDialogStructuredResult,
  OpenClawInvokeRequest,
  OpenClawRuntimeAgent,
  OpenClawRuntimeAgentContext,
  OpenClawRuntimeLogger,
} from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readDisplayString(value: unknown): string | null {
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return readString(value);
}

function readRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function getUserInput(request: OpenClawInvokeRequest): string {
  const direct =
    readString(request.input.user_input) ??
    readString(request.input.text) ??
    readString(request.input.message) ??
    readString(request.metadata?.user_input);
  return direct ?? "";
}

function extractEntities(
  userInput: string,
  input: Record<string, unknown>,
): Record<string, unknown> {
  const extracted = {
    ...readRecord(input.extracted_entities),
  };
  const normalizedInput = userInput.toLowerCase();
  const floorMatch = userInput.match(/\b(\d+)\s*F\b/i);
  if (floorMatch) {
    extracted.location = floorMatch[0].toUpperCase();
    extracted.target_floor = Number.parseInt(floorMatch[1], 10);
  }
  const roomMatch = userInput.match(/\broom\s+([A-Za-z0-9-]+)\b/i);
  if (roomMatch) {
    extracted.room = roomMatch[1];
  }
  if (!("item" in extracted) && normalizedInput.includes("package")) {
    extracted.item = "package";
  }
  if (!("action" in extracted) && normalizedInput.includes("deliver")) {
    extracted.action = "deliver";
  }
  return extracted;
}

function inferIntent(
  userInput: string,
  input: Record<string, unknown>,
  extractedEntities: Record<string, unknown>,
): Record<string, unknown> {
  const providedIntent = readRecord(input.parsed_intent);
  if (Object.keys(providedIntent).length > 0) {
    return providedIntent;
  }

  const normalizedInput = userInput.toLowerCase();
  const targetFloor =
    typeof extractedEntities.target_floor === "number" ? extractedEntities.target_floor : null;
  const sourceFloor =
    typeof extractedEntities.source_floor === "number" ? extractedEntities.source_floor : null;
  const deliverIntent = normalizedInput.includes("deliver");
  const retrieveIntent =
    normalizedInput.includes("retrieve") ||
    normalizedInput.includes("fetch") ||
    normalizedInput.includes("pick up") ||
    normalizedInput.includes("pickup") ||
    normalizedInput.includes("拿") ||
    normalizedInput.includes("取");
  const intentType = deliverIntent
    ? "deliver_package"
    : retrieveIntent
      ? "retrieve_package"
      : "unknown";
  const clarificationRequired =
    (deliverIntent && targetFloor === null) || (retrieveIntent && sourceFloor === null);

  return {
    intent_type: intentType,
    entities: extractedEntities,
    parameters:
      intentType === "deliver_package"
        ? {
            target_floor: targetFloor,
          }
        : intentType === "retrieve_package"
          ? {
              source_floor: sourceFloor,
            }
          : {},
    confidence: deliverIntent || retrieveIntent ? 0.92 : 0.35,
    clarification_required: clarificationRequired,
  };
}

function buildReplyMessage(params: {
  userInput: string;
  clarificationRequired: boolean;
  handoffReady: boolean;
  extractedEntities: Record<string, unknown>;
  parsedIntent: Record<string, unknown>;
  basePayload: Record<string, unknown>;
}): string {
  if (params.clarificationRequired) {
    const intentType = readString(params.parsedIntent.intent_type);
    if (intentType === "retrieve_package") {
      return "Which floor should I retrieve the package from?";
    }
    return "Which floor should I deliver the package to?";
  }
  if (params.handoffReady) {
    const intentType = readString(params.parsedIntent.intent_type);
    const floor =
      readDisplayString(params.extractedEntities.location) ??
      readDisplayString(params.extractedEntities.source_floor) ??
      readDisplayString(params.extractedEntities.target_floor) ??
      "target";
    if (intentType === "retrieve_package") {
      return `Acknowledged. Preparing handoff to retrieve the package from ${floor}.`;
    }
    return `Acknowledged. Preparing handoff for delivery to ${floor}.`;
  }
  const explicitReply =
    readString(params.basePayload.reply_message) ?? readString(params.basePayload.message);
  if (explicitReply) {
    return explicitReply;
  }
  if (!params.userInput) {
    return "Please describe what you want me to do.";
  }
  return "I need a little more detail before I can continue.";
}

function buildHandoffPayload(params: {
  request: OpenClawInvokeRequest;
  parsedIntent: Record<string, unknown>;
  extractedEntities: Record<string, unknown>;
}): OpenClawDialogHandoffPayload | null {
  const identityId =
    readString(params.request.input.identity_id) ??
    readString(params.request.metadata?.identity_id) ??
    readString(params.request.caller_subsystem);
  if (!identityId) {
    return null;
  }

  return {
    contract_version: OC_DIALOG_AGENT_HANDOFF_VERSION,
    target_contract: BC_INGEST_REQUEST_VERSION,
    identity_id: identityId,
    conversation_id: params.request.conversation_id,
    trace_id: params.request.trace_id,
    channel: readString(params.request.input.channel) ?? undefined,
    user_input: getUserInput(params.request) || undefined,
    session_context: readRecord(params.request.input.session_context),
    intent: params.parsedIntent,
    parameters: readRecord(params.parsedIntent.parameters),
    context: {
      channel: readString(params.request.input.channel),
      session_context: readRecord(params.request.input.session_context),
      trace_id: params.request.trace_id,
      caller_subsystem: params.request.caller_subsystem,
      extracted_entities: params.extractedEntities,
    },
  };
}

function normalizeDialogResult(params: {
  request: OpenClawInvokeRequest;
  basePayload: Record<string, unknown>;
}): OpenClawDialogStructuredResult {
  const extractedEntities = {
    ...extractEntities(getUserInput(params.request), params.request.input),
    ...readRecord(params.basePayload.extracted_entities),
  };
  const parsedIntent = {
    ...inferIntent(getUserInput(params.request), params.request.input, extractedEntities),
    ...readRecord(params.basePayload.parsed_intent),
  };
  const clarificationRequired =
    typeof params.basePayload.clarification_required === "boolean"
      ? params.basePayload.clarification_required
      : Boolean(parsedIntent.clarification_required);
  const handoffPayload =
    readRecord(params.basePayload.handoff_payload).identity_id !== undefined
      ? (params.basePayload.handoff_payload as OpenClawDialogHandoffPayload)
      : buildHandoffPayload({
          request: params.request,
          parsedIntent,
          extractedEntities,
        });
  const handoffReady =
    typeof params.basePayload.handoff_ready === "boolean"
      ? params.basePayload.handoff_ready
      : !clarificationRequired &&
        parsedIntent.intent_type === "deliver_package" &&
        handoffPayload !== null;
  const normalizedParsedIntent = {
    ...parsedIntent,
    clarification_required: clarificationRequired,
  };

  return {
    ...params.basePayload,
    reply_message: buildReplyMessage({
      userInput: getUserInput(params.request),
      clarificationRequired,
      handoffReady,
      extractedEntities,
      parsedIntent,
      basePayload: params.basePayload,
    }),
    clarification_required: clarificationRequired,
    parsed_intent: normalizedParsedIntent,
    extracted_entities: extractedEntities,
    handoff_ready: handoffReady,
    handoff_payload: handoffReady ? handoffPayload : null,
    intent: normalizedParsedIntent,
  };
}

export function applyOpenClawRuntimeBuiltins(params: {
  config: OpenClawAgentConfig;
  agent: OpenClawRuntimeAgent;
  logger?: OpenClawRuntimeLogger;
  handoffDispatcher?: OpenClawDialogHandoffDispatcher;
}): OpenClawRuntimeAgent {
  if (params.config.agent_type !== "dialog") {
    return params.agent;
  }
  const handoffDispatcher =
    params.handoffDispatcher ?? createEnvOpenClawDialogHandoffDispatcher({ logger: params.logger });

  return {
    async invoke(context: OpenClawRuntimeAgentContext): Promise<Record<string, unknown>> {
      const basePayload = await params.agent.invoke(context);
      const normalized = !isRecord(basePayload)
        ? normalizeDialogResult({
            request: context.request,
            basePayload: {},
          })
        : normalizeDialogResult({
            request: context.request,
            basePayload,
          });
      if (normalized.handoff_ready && normalized.handoff_payload) {
        normalized.bridge_dispatch = await handoffDispatcher.dispatch(normalized.handoff_payload);
      }
      if (!isRecord(basePayload)) {
        params.logger?.warn?.("openclaw dialog agent returned non-object payload", {
          agent_name: params.config.agent_name,
          request_id: context.request.request_id,
        });
        return normalized;
      }
      return normalized;
    },
  };
}
