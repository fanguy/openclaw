import { beforeEach, describe, expect, it, vi } from "vitest";
import * as hostRuntime from "../../gatca/runtime/host-runtime.js";
import { createDialogAgentRuntimeTool } from "./dialog-agent-runtime-tool.js";

describe("dialog_agent_runtime tool", () => {
  const invokeMock = vi.fn();

  beforeEach(() => {
    invokeMock.mockReset();
    vi.restoreAllMocks();
    vi.spyOn(hostRuntime, "getHostedOpenClawRuntime").mockResolvedValue({
      invoke: invokeMock,
    } as Awaited<ReturnType<typeof hostRuntime.getHostedOpenClawRuntime>>);
  });

  it("invokes the hosted dialog runtime with inferred session context", async () => {
    invokeMock.mockResolvedValue({
      status: "success",
      result: {
        clarification_required: false,
        handoff_ready: true,
      },
    });
    const tool = createDialogAgentRuntimeTool({
      agentSessionKey: "agent:main:main",
      agentChannel: "webchat",
      requesterSenderId: "user-123",
      sessionId: "sess-123",
    });

    const output = await tool.execute?.("call-1", {
      userInput: "請幫我把信拿到一樓",
    });

    expect(hostRuntime.getHostedOpenClawRuntime).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledTimes(1);
    const request = invokeMock.mock.calls[0]?.[0];
    expect(request).toMatchObject({
      agent_name: "dialog_agent",
      caller_subsystem: "OPENCLAW_MAIN_ORCHESTRATOR",
      conversation_id: "agent:main:main",
      input: {
        user_input: "請幫我把信拿到一樓",
        identity_id: "user-123",
        channel: "webchat",
        session_context: {
          requester_session_key: "agent:main:main",
          requester_session_id: "sess-123",
          requester_channel: "webchat",
        },
      },
    });
    expect(typeof request.request_id).toBe("string");
    expect(typeof request.trace_id).toBe("string");
    expect(output?.details).toMatchObject({
      status: "success",
      result: {
        clarification_required: false,
        handoff_ready: true,
      },
    });
  });

  it("respects explicit overrides", async () => {
    invokeMock.mockResolvedValue({
      status: "success",
      result: {
        clarification_required: true,
        handoff_ready: false,
      },
    });
    const tool = createDialogAgentRuntimeTool({
      agentSessionKey: "agent:main:main",
      agentChannel: "webchat",
      requesterSenderId: "user-123",
      sessionId: "sess-123",
    });

    await tool.execute?.("call-2", {
      userInput: "請他下樓",
      identityId: "person-42",
      channel: "telegram",
      conversationId: "conv-42",
      traceId: "trace-42",
      timeoutMs: 9000,
    });

    const request = invokeMock.mock.calls[0]?.[0];
    expect(request).toMatchObject({
      conversation_id: "conv-42",
      trace_id: "trace-42",
      timeout_ms: 9000,
      input: {
        identity_id: "person-42",
        channel: "telegram",
      },
    });
  });
});
