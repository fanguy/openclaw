import { describe, expect, it, vi } from "vitest";
import { applyOpenClawRuntimeBuiltins } from "./builtins.js";
import { OC_AGENT_INVOKE_REQUEST_VERSION } from "./interface-boundary.js";

describe("openclaw dialog handoff dispatch", () => {
  it("dispatches handoff payload when the dialog result is ready", async () => {
    const dispatch = vi
      .fn()
      .mockResolvedValue({
        status: "success",
        endpoint: "http://backend:8000/openclaw/bridge/handoff",
        http_status: 200,
      });
    const agent = applyOpenClawRuntimeBuiltins({
      config: {
        agent_name: "dialog_agent",
        agent_type: "dialog",
        enabled: true,
        provider: "local",
        model: "test",
        timeout_seconds: 5,
        retries: 0,
        contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
        capabilities: ["conversation"],
        config_path: "test",
      },
      agent: {
        async invoke() {
          return {
            reply_message: "ready",
            clarification_required: false,
            handoff_ready: true,
            parsed_intent: { intent_type: "deliver_package", parameters: { target_floor: 3 } },
            extracted_entities: {
              action: "deliver",
              item: "package",
              target_floor: 3,
              location: "3F",
            },
          };
        },
      },
      handoffDispatcher: { dispatch },
    });

    const result = await agent.invoke({
      config: {
        agent_name: "dialog_agent",
        agent_type: "dialog",
        enabled: true,
        provider: "local",
        model: "test",
        timeout_seconds: 5,
        retries: 0,
        contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
        capabilities: ["conversation"],
        config_path: "test",
      },
      request: {
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-1",
        agent_name: "dialog_agent",
        conversation_id: "conv-1",
        trace_id: "trace-1",
        input: {
          identity_id: "user-1",
          channel: "webchat",
          user_input: "deliver package to 3F",
          session_context: { robot_id: "robot-1" },
        },
      },
    });

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      handoff_ready: true,
      handoff_payload: {
        identity_id: "user-1",
        conversation_id: "conv-1",
      },
      bridge_dispatch: {
        status: "success",
      },
    });
  });

  it("does not dispatch when clarification is still required", async () => {
    const dispatch = vi.fn().mockResolvedValue({ status: "success" });
    const agent = applyOpenClawRuntimeBuiltins({
      config: {
        agent_name: "dialog_agent",
        agent_type: "dialog",
        enabled: true,
        provider: "local",
        model: "test",
        timeout_seconds: 5,
        retries: 0,
        contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
        capabilities: ["conversation"],
        config_path: "test",
      },
      agent: {
        async invoke() {
          return {
            clarification_required: true,
            handoff_ready: false,
            parsed_intent: { intent_type: "deliver_package", clarification_required: true },
            extracted_entities: { action: "deliver", item: "package" },
          };
        },
      },
      handoffDispatcher: { dispatch },
    });

    const result = await agent.invoke({
      config: {
        agent_name: "dialog_agent",
        agent_type: "dialog",
        enabled: true,
        provider: "local",
        model: "test",
        timeout_seconds: 5,
        retries: 0,
        contracts: ["OC_AGENT_INVOKE_REQUEST_V1", "OC_AGENT_INVOKE_RESULT_V1"],
        capabilities: ["conversation"],
        config_path: "test",
      },
      request: {
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-2",
        agent_name: "dialog_agent",
        input: {
          identity_id: "user-1",
          channel: "webchat",
          user_input: "deliver package",
          session_context: {},
        },
      },
    });

    expect(dispatch).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      clarification_required: true,
      handoff_ready: false,
      handoff_payload: null,
    });
  });
});
