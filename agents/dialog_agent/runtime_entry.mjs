function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function readRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function extractFloor(userInput) {
  const floorMatch = userInput.match(/\b(\d+)\s*F\b/i);
  if (!floorMatch) {
    return null;
  }
  return {
    value: Number.parseInt(floorMatch[1], 10),
    label: `${floorMatch[1]}F`,
  };
}

function parseIntent(userInput) {
  const normalized = userInput.toLowerCase();
  const floor = extractFloor(userInput);
  const isDelivery = normalized.includes("deliver");
  const mentionsPackage = normalized.includes("package");

  if (isDelivery) {
    return {
      reply_message: floor
        ? `Acknowledged. Preparing handoff for delivery to ${floor.label}.`
        : "Which floor should I deliver the package to?",
      clarification_required: floor === null,
      handoff_ready: floor !== null,
      parsed_intent: {
        intent_type: "deliver_package",
        confidence: floor ? 0.96 : 0.88,
        parameters: {
          target_floor: floor?.value ?? null,
        },
      },
      extracted_entities: {
        action: "deliver",
        item: mentionsPackage ? "package" : "item",
        ...(floor
          ? {
              location: floor.label,
              target_floor: floor.value,
            }
          : {}),
      },
    };
  }

  return {
    reply_message: "Please describe what you want me to do.",
    clarification_required: true,
    handoff_ready: false,
    parsed_intent: {
      intent_type: "unknown",
      confidence: 0.35,
      parameters: {},
    },
    extracted_entities: readRecord({}),
  };
}

export function createAgent() {
  return {
    async invoke({ request }) {
      const input = readRecord(request.input);
      const userInput =
        readString(input.user_input) || readString(input.text) || readString(input.message);

      return parseIntent(userInput);
    },
  };
}
