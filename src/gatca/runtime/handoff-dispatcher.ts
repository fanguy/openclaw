import type { OpenClawDialogHandoffPayload, OpenClawRuntimeLogger } from "./types.js";

export type OpenClawDialogHandoffDispatchResult = {
  status: "disabled" | "success" | "error";
  endpoint?: string;
  http_status?: number;
  response_body?: unknown;
  error?: string;
};

export type OpenClawDialogHandoffDispatcher = {
  dispatch: (payload: OpenClawDialogHandoffPayload) => Promise<OpenClawDialogHandoffDispatchResult>;
};

type CreateDispatcherParams = {
  logger?: OpenClawRuntimeLogger;
  fetchImpl?: typeof fetch;
};

function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function readTimeoutMs(): number {
  const raw = readEnv("OPENCLAW_BC_INGRESS_BRIDGE_TIMEOUT_MS");
  const parsed = Number.parseInt(raw || "5000", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5000;
}

export function createEnvOpenClawDialogHandoffDispatcher(
  params: CreateDispatcherParams = {},
): OpenClawDialogHandoffDispatcher {
  const endpoint = readEnv("OPENCLAW_BC_INGRESS_BRIDGE_URL");
  const token = readEnv("OPENCLAW_BC_INGRESS_BRIDGE_TOKEN");
  const timeoutMs = readTimeoutMs();
  const fetchImpl = params.fetchImpl ?? fetch;
  const logger = params.logger ?? {};

  return {
    async dispatch(payload) {
      if (!endpoint) {
        return { status: "disabled" };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(token ? { "x-openclaw-bridge-token": token } : {}),
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const bodyText = await response.text();
        let parsedBody: unknown = bodyText;
        try {
          parsedBody = bodyText ? JSON.parse(bodyText) : null;
        } catch {
          parsedBody = bodyText;
        }
        if (!response.ok) {
          logger.warn?.("openclaw dialog handoff dispatch failed", {
            endpoint,
            http_status: response.status,
          });
          return {
            status: "error",
            endpoint,
            http_status: response.status,
            response_body: parsedBody,
            error: `Bridge returned HTTP ${response.status}`,
          };
        }
        logger.info?.("openclaw dialog handoff dispatched", {
          endpoint,
          http_status: response.status,
        });
        return {
          status: "success",
          endpoint,
          http_status: response.status,
          response_body: parsedBody,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logger.error?.("openclaw dialog handoff dispatch errored", {
          endpoint,
          error: message,
        });
        return {
          status: "error",
          endpoint,
          error: message,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
