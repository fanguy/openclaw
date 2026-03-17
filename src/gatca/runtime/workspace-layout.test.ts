import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ensureCloudRuntimeWorkspaceLayout,
  resolveCloudRuntimeWorkspaceLayout,
} from "./workspace-layout.js";

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("gatca runtime workspace layout", () => {
  it("derives the normalized cloud runtime workspace layout from a home root", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-workspace-layout-"));
    tempRoots.push(homeRoot);

    const layout = resolveCloudRuntimeWorkspaceLayout(homeRoot);

    expect(layout).toEqual({
      home_root: homeRoot,
      worker_root: `${homeRoot}/opclaw_worker`.replace(/\\/g, "/"),
      workspaces_root: `${homeRoot}/workspaces`.replace(/\\/g, "/"),
      openclaw_docker_root: `${homeRoot}/workspaces/openclaw-docker`.replace(/\\/g, "/"),
      openclaw_repo_root: `${homeRoot}/workspaces/openclaw-docker`.replace(/\\/g, "/"),
      robot_runtime_cloud_root: `${homeRoot}/workspaces/robot-runtime-cloud`.replace(/\\/g, "/"),
      backend_root: `${homeRoot}/workspaces/backend`.replace(/\\/g, "/"),
      frontend_root: `${homeRoot}/workspaces/frontend`.replace(/\\/g, "/"),
    });
  });

  it("creates the cloud runtime workspace directories", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-workspace-layout-init-"));
    tempRoots.push(homeRoot);

    const layout = await ensureCloudRuntimeWorkspaceLayout(homeRoot);

    await expect(stat(layout.worker_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
    await expect(stat(layout.workspaces_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
    await expect(stat(layout.openclaw_docker_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
    await expect(stat(layout.robot_runtime_cloud_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
    await expect(stat(layout.backend_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
    await expect(stat(layout.frontend_root)).resolves.toMatchObject({
      isDirectory: expect.any(Function),
    });
  });
});
