function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function readRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function readGovernanceFlags(action, parameters) {
  const flags = [];
  if (parameters.requires_approval === true) {
    flags.push("approval_required");
  }
  if (action === "weather_lookup" && readString(parameters.location).toLowerCase() === "taipei") {
    return flags;
  }
  return flags;
}

function buildSkillOutput(action, parameters) {
  if (action === "send_notification") {
    return {
      delivered: true,
      channel: readString(parameters.channel) || "console",
      message: readString(parameters.message) || "notification sent",
    };
  }

  if (action === "weather_lookup") {
    return {
      location: readString(parameters.location) || "unknown",
      temperature_c: 24,
      condition: "sunny",
    };
  }

  return {
    action,
    acknowledged: true,
    parameters,
  };
}

function inferCapability(action, requestCapability) {
  if (requestCapability) {
    return requestCapability;
  }
  if (action === "send_notification") {
    return "notification";
  }
  if (action === "weather_lookup") {
    return "retrieval";
  }
  return "execution_support";
}

export function createAgent() {
  return {
    async invoke({ request }) {
      const input = readRecord(request.input);
      const action = readString(input.action) || "unknown_action";
      const parameters = readRecord(input.parameters);

      return {
        action,
        capability: inferCapability(action, readString(request.capability)),
        execution_status: "completed",
        output: buildSkillOutput(action, parameters),
        governance_flags: readGovernanceFlags(action, parameters),
      };
    },
  };
}
