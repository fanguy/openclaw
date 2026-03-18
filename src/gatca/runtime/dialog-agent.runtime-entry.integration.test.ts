import { describe, expect, it } from "vitest";
import {
  initializeOpenClawRuntime,
  loadExternalOpenClawAgent,
  loadOpenClawAgentConfig,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
} from "./index.js";
import { resolveHostedAgentManifestPath } from "./runtime-paths.js";

const DIALOG_AGENT_CONFIG_PATH = resolveHostedAgentManifestPath("dialog_agent");

describe("gatca dialog agent host runtime integration", () => {
  it("loads the real dialog_agent.yaml from the repo-local agents root", async () => {
    const config = await loadOpenClawAgentConfig(DIALOG_AGENT_CONFIG_PATH);

    expect(config).toMatchObject({
      agent_name: "dialog_agent",
      agent_type: "dialog",
      runtime_entry: "../runtime_entry.mjs",
    });
  });

  it("finds and imports the real runtime_entry.mjs", async () => {
    const config = await loadOpenClawAgentConfig(DIALOG_AGENT_CONFIG_PATH);
    const agent = await loadExternalOpenClawAgent(config);
    const payload = await agent.invoke({
      config,
      request: {
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-import",
        agent_name: "dialog_agent",
        input: { user_input: "deliver package" },
      },
    });

    expect(payload).toMatchObject({
      reply_message: expect.any(String),
      clarification_required: expect.any(Boolean),
      parsed_intent: {
        intent_type: "deliver_package",
      },
    });
  });

  it("returns a structured clarification result through the real host runtime chain", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-clarify",
      agent_name: "dialog_agent",
      conversation_id: "conv-100",
      input: {
        identity_id: "user_42",
        channel: "telegram",
        user_input: "deliver package",
        session_context: {
          locale: "en-US",
        },
      },
      capability: "conversation",
    });

    expect(result.status).toBe("success");
    expect(result.result).toMatchObject({
      clarification_required: true,
      handoff_ready: false,
      reply_message: "Which floor should I deliver the package to?",
      parsed_intent: {
        intent_type: "deliver_package",
        clarification_required: true,
      },
      extracted_entities: {
        action: "deliver",
        item: "package",
      },
    });
  });

  it("returns a handoff-ready payload for delivery requests with a resolved floor", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-handoff",
      agent_name: "dialog_agent",
      conversation_id: "conv-200",
      trace_id: "trace-300",
      input: {
        identity_id: "user_99",
        channel: "telegram",
        user_input: "deliver package to 3F",
        session_context: {
          locale: "en-US",
          source: "host-runtime-test",
        },
      },
      capability: "conversation",
      caller_subsystem: "BC Ingest Gateway",
    });

    expect(result.status).toBe("success");
    expect(result.contract_version).toBe(OC_AGENT_INVOKE_RESULT_VERSION);
    expect(result.result).toMatchObject({
      clarification_required: false,
      handoff_ready: true,
      parsed_intent: {
        intent_type: "deliver_package",
      },
      extracted_entities: {
        target_floor: 3,
        action: "deliver",
        item: "package",
      },
      handoff_payload: {
        contract_version: "OC_DIALOG_AGENT_HANDOFF_V1",
        target_contract: "BC_INGEST_REQUEST_V1",
        identity_id: "user_99",
        conversation_id: "conv-200",
        trace_id: "trace-300",
        channel: "telegram",
        user_input: "deliver package to 3F",
      },
      reply_message: "Acknowledged. Preparing handoff for delivery to 3F.",
    });
  });

  it("returns a handoff-ready payload for Chinese retrieval requests with a resolved floor", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-fetch-zh",
      agent_name: "dialog_agent",
      conversation_id: "conv-zh-1",
      trace_id: "trace-zh-1",
      input: {
        identity_id: "user_101",
        channel: "webchat",
        user_input: "幫我去一樓拿包裹",
        session_context: {
          locale: "zh-TW",
        },
      },
      capability: "conversation",
      caller_subsystem: "OPENCLAW_MAIN_ORCHESTRATOR",
    });

    expect(result.status).toBe("success");
    expect(result.result).toMatchObject({
      clarification_required: false,
      handoff_ready: true,
      reply_message: "Acknowledged. Preparing handoff to retrieve the package from 1F.",
      parsed_intent: {
        intent_type: "retrieve_package",
        clarification_required: false,
        parameters: {
          source_floor: 1,
        },
      },
      extracted_entities: {
        action: "retrieve",
        item: "package",
        source_floor: 1,
      },
      handoff_payload: {
        identity_id: "user_101",
        conversation_id: "conv-zh-1",
        trace_id: "trace-zh-1",
        channel: "webchat",
        user_input: "幫我去一樓拿包裹",
      },
    });
  });

  it("keeps clarification_required consistent between top-level and parsed_intent for retrieval clarifications", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-fetch-clarify-zh",
      agent_name: "dialog_agent",
      conversation_id: "conv-zh-clarify-1",
      trace_id: "trace-zh-clarify-1",
      input: {
        identity_id: "user_102",
        channel: "webchat",
        user_input: "幫我拿包裹",
        session_context: {
          locale: "zh-TW",
        },
      },
      capability: "conversation",
      caller_subsystem: "OPENCLAW_MAIN_ORCHESTRATOR",
    });

    expect(result.status).toBe("success");
    expect(result.result).toMatchObject({
      clarification_required: true,
      handoff_ready: false,
      reply_message: "Which floor should I retrieve the package from?",
      parsed_intent: {
        intent_type: "retrieve_package",
        clarification_required: true,
        parameters: {
          source_floor: null,
        },
      },
    });
  });
});
