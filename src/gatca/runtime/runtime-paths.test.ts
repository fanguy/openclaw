import { describe, expect, it } from "vitest";
import {
  resolveDefaultOpenClawRepoRoot,
  resolveHostedAgentManifestPath,
  resolveHostedAgentResourcesRoot,
  resolveHostedAgentRoot,
  resolveHostedAgentsRoot,
} from "./runtime-paths.js";

describe("gatca runtime paths", () => {
  it("defaults the hosted-agent root to the repo-local agents directory", () => {
    expect(resolveHostedAgentsRoot()).toBe(
      `${resolveDefaultOpenClawRepoRoot()}/agents`.replace(/\\/g, "/"),
    );
  });

  it("derives the hosted agent workspace layout from the repo-local agents root", () => {
    expect(resolveHostedAgentRoot("dialog_agent")).toBe(
      `${resolveDefaultOpenClawRepoRoot()}/agents/dialog_agent`.replace(/\\/g, "/"),
    );
    expect(resolveHostedAgentResourcesRoot("dialog_agent")).toBe(
      `${resolveDefaultOpenClawRepoRoot()}/agents/dialog_agent/resources`.replace(/\\/g, "/"),
    );
    expect(resolveHostedAgentManifestPath("dialog_agent")).toBe(
      `${resolveDefaultOpenClawRepoRoot()}/agents/dialog_agent/resources/dialog_agent.yaml`.replace(
        /\\/g,
        "/",
      ),
    );
  });
});
