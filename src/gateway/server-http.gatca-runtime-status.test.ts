import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_NONE,
  AUTH_TOKEN,
  createRequest,
  createResponse,
  dispatchRequest,
  withGatewayServer,
} from "./server-http.test-harness.js";

const hoisted = vi.hoisted(() => ({
  getHostedOpenClawRuntimeStatus: vi.fn(),
}));

vi.mock("../gatca/runtime/host-runtime.js", () => ({
  getHostedOpenClawRuntimeStatus: hoisted.getHostedOpenClawRuntimeStatus,
}));

describe("gateway GATCA runtime status endpoint", () => {
  beforeEach(() => {
    hoisted.getHostedOpenClawRuntimeStatus.mockReset();
    hoisted.getHostedOpenClawRuntimeStatus.mockResolvedValue({
      status: "ready",
      started_at: "2026-03-12T00:00:00.000Z",
      config_root: "/external-agents",
      agent_count: 3,
      registered_agents: [
        {
          agent_name: "dialog_agent",
          agent_type: "dialog",
          enabled: true,
          capabilities: ["conversation"],
          config_path: "/external-agents/dialog_agent/resources/dialog_agent.yaml",
          runtime_entry: "../runtime_entry.mjs",
        },
      ],
    });
  });

  it("returns local runtime status without explicit auth", async () => {
    await withGatewayServer({
      prefix: "gatca-runtime-status-local",
      resolvedAuth: AUTH_TOKEN,
      run: async (server) => {
        const req = createRequest({ path: "/__openclaw/gatca-runtime-status.json" });
        const { res, getBody } = createResponse();
        await dispatchRequest(server, req, res);

        expect(res.statusCode).toBe(200);
        expect(JSON.parse(getBody())).toMatchObject({
          status: "ready",
          config_root: "/external-agents",
          agent_count: 3,
        });
      },
    });
  });

  it("accepts token query auth for remote status requests", async () => {
    await withGatewayServer({
      prefix: "gatca-runtime-status-remote-token",
      resolvedAuth: AUTH_TOKEN,
      run: async (server) => {
        const req = createRequest({
          path: "/__openclaw/gatca-runtime-status.json?token=test-token",
          remoteAddress: "10.0.0.8",
          host: "gateway.test",
        });
        const { res, getBody } = createResponse();
        await dispatchRequest(server, req, res);

        expect(res.statusCode).toBe(200);
        expect(JSON.parse(getBody())).toMatchObject({
          status: "ready",
          agent_count: 3,
        });
      },
    });
  });

  it("rejects unauthenticated remote status requests", async () => {
    await withGatewayServer({
      prefix: "gatca-runtime-status-unauthorized",
      resolvedAuth: AUTH_TOKEN,
      run: async (server) => {
        const req = createRequest({
          path: "/__openclaw/gatca-runtime-status.json",
          remoteAddress: "10.0.0.8",
          host: "gateway.test",
        });
        const { res, getBody } = createResponse();
        await dispatchRequest(server, req, res);

        expect(res.statusCode).toBe(401);
        expect(getBody()).toContain("Unauthorized");
      },
    });
  });

  it("supports HEAD requests", async () => {
    await withGatewayServer({
      prefix: "gatca-runtime-status-head",
      resolvedAuth: AUTH_NONE,
      run: async (server) => {
        const req = createRequest({
          path: "/__openclaw/gatca-runtime-status.json",
          method: "HEAD",
        });
        const { res, getBody } = createResponse();
        await dispatchRequest(server, req, res);

        expect(res.statusCode).toBe(200);
        expect(getBody()).toBe("");
      },
    });
  });
});
