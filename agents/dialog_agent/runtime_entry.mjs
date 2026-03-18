function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function readRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function parseChineseFloor(raw) {
  const normalized = raw.replace(/\s+/g, "");
  if (/^\d+$/.test(normalized)) {
    return Number.parseInt(normalized, 10);
  }
  const digits = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
  };
  if (normalized === "十") {
    return 10;
  }
  if (digits[normalized]) {
    return digits[normalized];
  }
  if (normalized.length === 2 && normalized[0] === "十" && digits[normalized[1]]) {
    return 10 + digits[normalized[1]];
  }
  if (normalized.length === 2 && digits[normalized[0]] && normalized[1] === "十") {
    return digits[normalized[0]] * 10;
  }
  if (
    normalized.length === 3 &&
    digits[normalized[0]] &&
    normalized[1] === "十" &&
    digits[normalized[2]]
  ) {
    return digits[normalized[0]] * 10 + digits[normalized[2]];
  }
  return null;
}

function extractFloor(userInput) {
  const floorPatterns = [/\b(\d+)\s*F\b/i, /([一二三四五六七八九十\d]+)\s*樓/u];
  for (const pattern of floorPatterns) {
    const floorMatch = userInput.match(pattern);
    if (!floorMatch) {
      continue;
    }
    const raw = floorMatch[1];
    const floorNumber = /^\d+$/.test(raw)
      ? Number.parseInt(raw, 10)
      : parseChineseFloor(raw.trim());
    if (floorNumber === null) {
      continue;
    }
    return {
      value: floorNumber,
      label: `${floorNumber}F`,
    };
  }
  return null;
}

function isDeliverRequest(normalized) {
  return (
    normalized.includes("deliver") ||
    normalized.includes("送") ||
    normalized.includes("交給") ||
    normalized.includes("拿給")
  );
}

function isRetrieveRequest(normalized) {
  return (
    normalized.includes("retrieve") ||
    normalized.includes("fetch") ||
    normalized.includes("pick up") ||
    normalized.includes("pickup") ||
    normalized.includes("拿") ||
    normalized.includes("取")
  );
}

function mentionsPackage(normalized) {
  return (
    normalized.includes("package") ||
    normalized.includes("parcel") ||
    normalized.includes("包裹") ||
    normalized.includes("信件") ||
    normalized.includes("信")
  );
}

function buildReply({ mode, floor }) {
  if (mode === "deliver") {
    return floor
      ? `Acknowledged. Preparing handoff for delivery to ${floor.label}.`
      : "Which floor should I deliver the package to?";
  }
  if (mode === "retrieve") {
    return floor
      ? `Acknowledged. Preparing handoff to retrieve the package from ${floor.label}.`
      : "Which floor should I retrieve the package from?";
  }
  return "Please describe what you want me to do.";
}

function parseIntent(userInput) {
  const normalized = userInput.toLowerCase();
  const floor = extractFloor(userInput);
  const deliverRequest = isDeliverRequest(normalized);
  const retrieveRequest = isRetrieveRequest(normalized);
  const packageMentioned = mentionsPackage(normalized);

  if (deliverRequest || retrieveRequest) {
    const mode = deliverRequest ? "deliver" : "retrieve";
    const intentType = mode === "deliver" ? "deliver_package" : "retrieve_package";
    const clarificationRequired = floor === null;
    return {
      reply_message: buildReply({ mode, floor }),
      clarification_required: clarificationRequired,
      handoff_ready: !clarificationRequired,
      parsed_intent: {
        intent_type: intentType,
        confidence: floor ? 0.95 : 0.86,
        clarification_required: clarificationRequired,
        parameters:
          mode === "deliver"
            ? {
                target_floor: floor?.value ?? null,
              }
            : {
                source_floor: floor?.value ?? null,
              },
      },
      extracted_entities: {
        action: mode === "deliver" ? "deliver" : "retrieve",
        item: packageMentioned ? "package" : "item",
        ...(floor
          ? mode === "deliver"
            ? {
                location: floor.label,
                target_floor: floor.value,
              }
            : {
                location: floor.label,
                source_floor: floor.value,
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
      clarification_required: true,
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
