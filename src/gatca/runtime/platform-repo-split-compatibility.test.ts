import { describe, expect, it } from "vitest";
import { initializeOpenClawRuntime } from "./initializer.js";
import {
  BC_INGEST_REQUEST_VERSION,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  OC_DIALOG_AGENT_HANDOFF_VERSION,
} from "./interface-boundary.js";
import { resolveCloudRuntimeWorkspaceLayout } from "./workspace-layout.js";

describe("platform repo split compatibility", () => {
  it("keeps backend and frontend as sibling workspace repos without changing runtime roots", () => {
    const layout = resolveCloudRuntimeWorkspaceLayout("/tmp/platform-split-home");

    expect(layout.openclaw_docker_root).toBe("/tmp/platform-split-home/workspaces/openclaw-docker");
    expect(layout.robot_runtime_cloud_root).toBe(
      "/tmp/platform-split-home/workspaces/robot-runtime-cloud",
    );
    expect(layout.backend_root).toBe("/tmp/platform-split-home/workspaces/backend");
    expect(layout.frontend_root).toBe("/tmp/platform-split-home/workspaces/frontend");
  });

  it("preserves dialog handoff compatibility for backend ingest after the platform split", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const result = await runtime.invoke({
      contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
      request_id: "req-platform-dialog",
      agent_name: "dialog_agent",
      caller_subsystem: "BC Ingest Gateway",
      conversation_id: "conv-platform-01",
      trace_id: "trace-platform-01",
      capability: "conversation",
      input: {
        identity_id: "user-platform-01",
        channel: "frontend_chat",
        user_input: "deliver package to 5F",
        session_context: {
          source_repo: "backend",
        },
      },
    });

    expect(result.contract_version).toBe(OC_AGENT_INVOKE_RESULT_VERSION);
    expect(result.status).toBe("success");
    expect(result.result).toMatchObject({
      handoff_ready: true,
      handoff_payload: {
        contract_version: OC_DIALOG_AGENT_HANDOFF_VERSION,
        target_contract: BC_INGEST_REQUEST_VERSION,
        identity_id: "user-platform-01",
        conversation_id: "conv-platform-01",
        trace_id: "trace-platform-01",
      },
    });
  });

  it("preserves backend-to-runtime invocation compatibility for reasoning and skill agents", async () => {
    const runtime = await initializeOpenClawRuntime({
      allow_missing_agents_root: false,
    });

    const [reasoningResult, skillResult] = await Promise.all([
      runtime.invoke({
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-platform-reasoning",
        agent_name: "execution_plan_reasoning_agent",
        caller_subsystem: "BC Planner",
        capability: "plan_suggestion",
        input: {
          goal: "deliver medication to room 502",
          context: {
            source_repo: "backend",
          },
        },
      }),
      runtime.invoke({
        contract_version: OC_AGENT_INVOKE_REQUEST_VERSION,
        request_id: "req-platform-skill",
        agent_name: "skill_agent",
        caller_subsystem: "BC Runtime",
        capability: "notification",
        input: {
          action: "send_notification",
          parameters: {
            channel: "console",
            message: "robot arrived at floor 5",
          },
          context: {
            source_repo: "backend",
          },
        },
      }),
    ]);

    expect(reasoningResult).toMatchObject({
      contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
      status: "success",
      metadata: {
        caller_subsystem: "BC Planner",
      },
      result: {
        interpreted_goal: "deliver medication to room 502",
      },
    });

    expect(skillResult).toMatchObject({
      contract_version: OC_AGENT_INVOKE_RESULT_VERSION,
      status: "success",
      metadata: {
        caller_subsystem: "BC Runtime",
      },
      result: {
        action: "send_notification",
        capability: "notification",
        execution_status: "completed",
      },
    });
  });
});
