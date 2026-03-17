function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function readRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function readStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((entry) => readString(entry)).filter(Boolean);
}

function inferSuggestedTools(goal, context) {
  const tools = new Set(["check_policy", "lookup_map"]);
  const normalizedGoal = goal.toLowerCase();
  const constraints = readStringArray(context.constraints).map((entry) => entry.toLowerCase());

  if (
    normalizedGoal.includes("deliver") ||
    context.external_capability_required === true ||
    constraints.some((entry) => entry.includes("clearance") || entry.includes("verify"))
  ) {
    tools.add("consult_skill_agent");
  }

  if (normalizedGoal.includes("inspect") || normalizedGoal.includes("prerequisite")) {
    tools.add("gather_context");
  }

  return [...tools];
}

function inferRiskFlags(context) {
  const riskFlags = [];
  if (context.requires_cc_review === true) {
    riskFlags.push("governance_review_required");
  }
  if (Array.isArray(context.constraints) && context.constraints.length > 0) {
    riskFlags.push("constraint_validation_required");
  }
  if (context.external_capability_required === true) {
    riskFlags.push("external_capability_dependency");
  }
  return riskFlags;
}

function buildOrderedSteps(goal, context) {
  const steps = [
    `Interpret the requested objective: ${goal}.`,
    "Check policy and safety constraints before execution planning.",
    "Resolve map and location context needed to ground the plan.",
  ];

  if (Array.isArray(context.constraints) && context.constraints.length > 0) {
    steps.push(`Validate explicit constraints: ${context.constraints.join("; ")}.`);
  }

  if (context.external_capability_required === true) {
    steps.push("Consult the skill agent for any external capability dependency.");
  }

  steps.push("Return an ordered execution suggestion to BC Planner for final decision.");
  return steps;
}

export function createAgent() {
  return {
    async invoke({ request }) {
      const input = readRecord(request.input);
      const goal =
        readString(input.goal) ||
        readString(input.task) ||
        readString(input.objective) ||
        "unspecified goal";
      const context = readRecord(input.context);
      const orderedSteps = buildOrderedSteps(goal, context);
      const suggestedTools = inferSuggestedTools(goal, context);
      const riskFlags = inferRiskFlags(context);

      return {
        interpreted_goal: goal,
        proposed_plan: `Proposed execution plan for ${goal}: ${orderedSteps.join(" ")}`,
        ordered_steps: orderedSteps,
        suggested_tools: suggestedTools,
        risk_flags: riskFlags,
        planner_notes:
          "Execution Plan Reasoning Agent provides planning support only; BC Planner retains execution authority.",
      };
    },
  };
}
