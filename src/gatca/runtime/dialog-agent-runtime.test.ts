import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  initializeOpenClawRuntime,
  loadExternalOpenClawAgent,
  loadOpenClawAgentConfig,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  resolveExternalAgentEntry,
} from "./index.js";
import { resolveHostedAgentManifestPath, resolveHostedAgentRoot } from "./runtime-paths.js";

const dialogAgentConfigPath = resolveHostedAgentManifestPath("dialog_agent");
const dialogRuntimeEntryPath = join(resolveHostedAgentRoot("dialog_agent"), "runtime_entry.mjs");

describe("dialog agent hosted runtime integration", () => {
  it("loads the repo-local dialog agent yaml through the runtime config loader", async () => {
    const config = await loadOpenClawAgentConfig(dialogAgentConfigPath);

    expect(config.agent_name).toBe("dialog_agent");
    expect(config.agent_type).toBe("dialog");
    expect(config.runtime_entry).toBe("../runtime_entry.mjs");
    expect(config.capabilities).toContain("handoff_preparation");
  });

  it("resolves and imports the repo-local runtime_entry.mjs entrypoint", async () => {
    const config = await loadOpenClawAgentConfig(dialogAgentConfigPath);
    const entryPath = resolveExternalAgentEntry(config);
    const agent = await loadExternalOpenClawAgent(config);

    expect(entryPath).toBe(dialogRuntimeEntryPath);
    expect(typeof agent.invoke).toBe("function");
  });

  it("routes dialog invocation through the host runtime chain and returns a structured handoff-ready result", async () => {
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
      logger,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-dialog-1",
      agent_name: "dialog_agent",
      capability: "conversation",
      caller_subsystem: "BC Ingest Gateway",
      conversation_id: "conv-100",
      trace_id: "trace-100",
      input: {
        identity_id: "user-42",
        channel: "frontend_chat",
        user_input: "deliver package to 3F",
        session_context: {
          locale: "zh-TW",
        },
      },
    });

    expect(result).toMatchObject({
      status: "success",
      request_id: "req-dialog-1",
      agent_name: "dialog_agent",
      result: {
        reply_message: "Acknowledged. Preparing handoff for delivery to 3F.",
        clarification_required: false,
        parsed_intent: {
          intent_type: "deliver_package",
        },
        extracted_entities: {
          target_floor: 3,
        },
        handoff_ready: true,
        handoff_payload: {
          identity_id: "user-42",
          conversation_id: "conv-100",
        },
      },
      metadata: {
        conversation_id: "conv-100",
        trace_id: "trace-100",
      },
    });
    expect(logger.info).toHaveBeenCalledWith(
      "openclaw runtime invocation completed",
      expect.objectContaining({
        request_id: "req-dialog-1",
        agent_name: "dialog_agent",
        conversation_id: "conv-100",
        clarification_required: false,
        handoff_ready: true,
      }),
    );
  });

  it("returns a clarification path when the delivery request is incomplete", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-dialog-2",
      agent_name: "dialog_agent",
      capability: "conversation",
      conversation_id: "conv-clarify-1",
      input: {
        identity_id: "user-42",
        channel: "frontend_chat",
        user_input: "deliver package",
        session_context: {},
      },
    });

    expect(result).toMatchObject({
      status: "success",
      result: {
        clarification_required: true,
        handoff_ready: false,
        parsed_intent: {
          clarification_required: true,
        },
        handoff_payload: null,
      },
    });
    expect(result.result?.reply_message).toContain("floor");
  });

  it("recognizes Chinese retrieval requests and makes them handoff-ready", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-dialog-zh-1",
      agent_name: "dialog_agent",
      capability: "conversation",
      caller_subsystem: "BC Ingest Gateway",
      conversation_id: "conv-zh-100",
      trace_id: "trace-zh-100",
      input: {
        identity_id: "user-88",
        channel: "frontend_chat",
        user_input: "幫我去一樓拿包裹",
        session_context: {
          locale: "zh-TW",
        },
      },
    });

    expect(result).toMatchObject({
      status: "success",
      result: {
        reply_message: "Acknowledged. Preparing handoff to retrieve the package from 1F.",
        clarification_required: false,
        parsed_intent: {
          intent_type: "retrieve_package",
          clarification_required: false,
        },
        extracted_entities: {
          source_floor: 1,
        },
        handoff_ready: true,
        handoff_payload: {
          identity_id: "user-88",
          conversation_id: "conv-zh-100",
        },
      },
      metadata: {
        conversation_id: "conv-zh-100",
        trace_id: "trace-zh-100",
      },
    });
  });

  it("keeps retrieval clarification_required aligned in the hosted runtime result", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-dialog-zh-clarify-2",
      agent_name: "dialog_agent",
      capability: "conversation",
      conversation_id: "conv-zh-clarify-2",
      input: {
        identity_id: "user-89",
        channel: "frontend_chat",
        user_input: "幫我拿包裹",
        session_context: {
          locale: "zh-TW",
        },
      },
    });

    expect(result).toMatchObject({
      status: "success",
      result: {
        clarification_required: true,
        handoff_ready: false,
        parsed_intent: {
          intent_type: "retrieve_package",
          clarification_required: true,
          parameters: {
            source_floor: null,
          },
        },
        handoff_payload: null,
      },
    });
    expect(result.result?.reply_message).toContain("retrieve the package from");
  });
});
