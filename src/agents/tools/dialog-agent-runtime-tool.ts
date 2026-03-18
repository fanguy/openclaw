import { randomUUID } from "node:crypto";
import { Type } from "@sinclair/typebox";
import { getHostedOpenClawRuntime } from "../../gatca/runtime/host-runtime.js";
import { OC_AGENT_INVOKE_REQUEST_VERSION } from "../../gatca/runtime/types.js";
import type { GatewayMessageChannel } from "../../utils/message-channel.js";
import type { AnyAgentTool } from "./common.js";
import { jsonResult, readStringParam } from "./common.js";

const DialogAgentRuntimeToolSchema = Type.Object({
  userInput: Type.String({
    description: "Raw user request to be parsed/clarified by the hosted dialog_agent runtime.",
  }),
  identityId: Type.Optional(
    Type.String({
      description:
        "Stable end-user identity. Defaults to the trusted sender id from the current session.",
    }),
  ),
  channel: Type.Optional(
    Type.String({
      description: "Message channel hint such as webchat or telegram.",
    }),
  ),
  conversationId: Type.Optional(
    Type.String({
      description: "Conversation/session identifier. Defaults to the current agent session key.",
    }),
  ),
  traceId: Type.Optional(
    Type.String({
      description: "Optional trace identifier. Defaults to a generated UUID.",
    }),
  ),
  timeoutMs: Type.Optional(Type.Number({ minimum: 0 })),
});

export function createDialogAgentRuntimeTool(opts?: {
  agentSessionKey?: string;
  agentChannel?: GatewayMessageChannel;
  requesterSenderId?: string | null;
  sessionId?: string;
}): AnyAgentTool {
  return {
    label: "Dialog Runtime",
    name: "dialog_agent_runtime",
    description:
      "Invoke the hosted GATCA dialog_agent runtime. Use this for delivery, navigation, find-person, notify, contact lookup, or any request that should produce structured clarification/handoff instead of a generic subagent chat.",
    parameters: DialogAgentRuntimeToolSchema,
    execute: async (_toolCallId, args) => {
      const params = args as Record<string, unknown>;
      const userInput = readStringParam(params, "userInput", {
        required: true,
        label: "userInput",
      });
      const identityId =
        readStringParam(params, "identityId") ??
        opts?.requesterSenderId?.trim() ??
        opts?.sessionId?.trim() ??
        opts?.agentSessionKey?.trim() ??
        "openclaw-user";
      const channel = readStringParam(params, "channel") ?? opts?.agentChannel;
      const conversationId =
        readStringParam(params, "conversationId") ??
        opts?.agentSessionKey?.trim() ??
        opts?.sessionId?.trim() ??
        randomUUID();
      const traceId = readStringParam(params, "traceId") ?? randomUUID();
      const timeoutMs =
        typeof params.timeoutMs === "number" && Number.isFinite(params.timeoutMs)
          ? Math.max(0, Math.floor(params.timeoutMs))
          : undefined;

      const sessionContext: Record<string, unknown> = {};
      if (opts?.agentSessionKey?.trim()) {
        sessionContext.requester_session_key = opts.agentSessionKey.trim();
      }
      if (opts?.sessionId?.trim()) {
        sessionContext.requester_session_id = opts.sessionId.trim();
      }
      if (opts?.agentChannel) {
        sessionContext.requester_channel = opts.agentChannel;
      }

      const runtime = await getHostedOpenClawRuntime();
      const result = await runtime.invoke({
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: randomUUID(),
        agent_name: "dialog_agent",
        input: {
          user_input: userInput,
          identity_id: identityId,
          ...(channel ? { channel } : {}),
          session_context: sessionContext,
        },
        caller_subsystem: "OPENCLAW_MAIN_ORCHESTRATOR",
        conversation_id: conversationId,
        trace_id: traceId,
        ...(timeoutMs !== undefined ? { timeout_ms: timeoutMs } : {}),
      });

      return jsonResult(result);
    },
  };
}
