import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ensureRuntimeRepoOperationalization,
  resolveRuntimeRepoOperationalization,
} from "./runtime-repo-operationalization.js";

describe("runtime repo operationalization", () => {
  it("derives repo governance asset locations from the workspace root", () => {
    const homeRoot = "/tmp/runtime-repo-governance";
    const layout = resolveRuntimeRepoOperationalization(homeRoot);

    expect(layout.openclaw_docker.root).toBe(
      "/tmp/runtime-repo-governance/workspaces/openclaw-docker",
    );
    expect(layout.openclaw_docker.remotes).toEqual({
      origin: "git@github.com:gatca/openclaw-docker.git",
      upstream: "https://github.com/openclaw/openclaw.git",
    });
    expect(layout.robot_runtime_cloud.root).toBe(
      "/tmp/runtime-repo-governance/workspaces/robot-runtime-cloud",
    );
    expect(layout.robot_runtime_cloud.remotes).toEqual({
      origin: "git@github.com:gatca/robot-runtime-cloud.git",
    });
  });

  it("creates remote config and CI baseline files for runtime repos", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "runtime-repo-governance-"));
    const layout = await ensureRuntimeRepoOperationalization(homeRoot);

    const [openclawRemotes, openclawWorkflow, openclawOps, robotRemotes, robotWorkflow] =
      await Promise.all([
        readFile(layout.openclaw_docker.remote_config_path, "utf8"),
        readFile(layout.openclaw_docker.ci_workflow_path, "utf8"),
        readFile(layout.openclaw_docker.operations_readme_path, "utf8"),
        readFile(layout.robot_runtime_cloud.remote_config_path, "utf8"),
        readFile(layout.robot_runtime_cloud.ci_workflow_path, "utf8"),
      ]);

    expect(openclawRemotes).toContain("gatca/openclaw-docker.git");
    expect(openclawRemotes).toContain("github.com/openclaw/openclaw.git");
    expect(openclawWorkflow).toContain("runtime-smoke");
    expect(openclawWorkflow).toContain("dialog-agent-runtime.test.ts");
    expect(openclawWorkflow).toContain("chat.gatca-dialog-route.test.ts");
    expect(openclawOps).toContain("origin: git@github.com:gatca/openclaw-docker.git");
    expect(openclawOps).toContain("upstream: https://github.com/openclaw/openclaw.git");

    expect(robotRemotes).toContain("gatca/robot-runtime-cloud.git");
    expect(robotWorkflow).toContain("test -d mqtt_bridge");
    expect(robotWorkflow).toContain("test -d runtime_entry");
  });
});
