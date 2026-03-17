import { describe, expect, it } from "vitest";
import {
  BC_INGEST_REQUEST_VERSION,
  GATCA_ROBOT_COMMAND_VERSION,
  GATCA_ROBOT_MQTT_TOPICS,
  GATCA_ROBOT_TELEMETRY_VERSION,
  OC_AGENT_INVOKE_REQUEST_VERSION,
  OC_AGENT_INVOKE_RESULT_VERSION,
  OC_DIALOG_AGENT_HANDOFF_VERSION,
  OPENCLAW_RUNTIME_ENDPOINT_BASE_URL,
  OPENCLAW_RUNTIME_ENDPOINT_PORT,
  OPENCLAW_RUNTIME_HEALTHCHECK_PATH,
  OPENCLAW_RUNTIME_STATUS_PATH,
  isOpenClawRobotCommandPayload,
  isOpenClawRobotTelemetryPayload,
  resolveFrozenRuntimeEndpoint,
} from "./interface-boundary.js";

describe("gatca interface boundary freeze", () => {
  it("freezes invocation and handoff contract versions", () => {
    expect(OC_AGENT_INVOKE_REQUEST_VERSION).toBe("OC_AGENT_INVOKE_REQUEST_V1");
    expect(OC_AGENT_INVOKE_RESULT_VERSION).toBe("OC_AGENT_INVOKE_RESULT_V1");
    expect(OC_DIALOG_AGENT_HANDOFF_VERSION).toBe("OC_DIALOG_AGENT_HANDOFF_V1");
    expect(BC_INGEST_REQUEST_VERSION).toBe("BC_INGEST_REQUEST_V1");
  });

  it("freezes the runtime endpoint boundary", () => {
    expect(OPENCLAW_RUNTIME_ENDPOINT_PORT).toBe(18789);
    expect(OPENCLAW_RUNTIME_ENDPOINT_BASE_URL).toBe("http://runtime-host:18789");
    expect(OPENCLAW_RUNTIME_HEALTHCHECK_PATH).toBe("/healthz");
    expect(OPENCLAW_RUNTIME_STATUS_PATH).toBe("/__openclaw/gatca-runtime-status.json");
    expect(resolveFrozenRuntimeEndpoint()).toBe("http://runtime-host:18789");
    expect(resolveFrozenRuntimeEndpoint("gateway-host")).toBe("http://gateway-host:18789");
  });

  it("freezes the robot MQTT topic schema", () => {
    expect(GATCA_ROBOT_MQTT_TOPICS).toEqual({
      command: "gatca/robot/command",
      telemetry: "gatca/robot/telemetry",
      state: "gatca/robot/state",
    });
  });

  it("accepts the frozen robot command schema", () => {
    expect(
      isOpenClawRobotCommandPayload({
        contract_version: GATCA_ROBOT_COMMAND_VERSION,
        robot_id: "robot-01",
        command_id: "cmd-01",
        command_name: "deliver_package",
        issued_at: "2026-03-17T00:00:00.000Z",
        parameters: {
          target_floor: 3,
        },
      }),
    ).toBe(true);

    expect(
      isOpenClawRobotCommandPayload({
        contract_version: GATCA_ROBOT_COMMAND_VERSION,
        robot_id: "robot-01",
        command_id: "",
        command_name: "deliver_package",
        issued_at: "2026-03-17T00:00:00.000Z",
        parameters: {},
      }),
    ).toBe(false);
  });

  it("accepts the frozen robot telemetry schema", () => {
    expect(
      isOpenClawRobotTelemetryPayload({
        contract_version: GATCA_ROBOT_TELEMETRY_VERSION,
        robot_id: "robot-01",
        telemetry_id: "telemetry-01",
        emitted_at: "2026-03-17T00:00:00.000Z",
        status: "running",
        position: {
          x: 12.5,
          y: 4.1,
          heading_deg: 90,
        },
        metrics: {
          battery_percent: 88,
        },
      }),
    ).toBe(true);

    expect(
      isOpenClawRobotTelemetryPayload({
        contract_version: GATCA_ROBOT_TELEMETRY_VERSION,
        robot_id: "robot-01",
        telemetry_id: "telemetry-01",
        emitted_at: "2026-03-17T00:00:00.000Z",
        status: "unknown",
        metrics: {},
      }),
    ).toBe(false);
  });
});
