import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ensureRobotRuntimeCloudWorkspace,
  resolveRobotRuntimeCloudLayout,
} from "./robot-runtime-cloud-layout.js";

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("robot runtime cloud workspace layout", () => {
  it("derives the extracted robot runtime workspace module layout", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-robot-runtime-cloud-layout-"));
    tempRoots.push(homeRoot);

    const layout = resolveRobotRuntimeCloudLayout(homeRoot);

    expect(layout.root).toBe(`${homeRoot}/workspaces/robot-runtime-cloud`.replace(/\\/g, "/"));
    expect(layout.mqtt_bridge_root).toBe(
      `${homeRoot}/workspaces/robot-runtime-cloud/mqtt_bridge`.replace(/\\/g, "/"),
    );
    expect(layout.robot_dispatcher_root).toBe(
      `${homeRoot}/workspaces/robot-runtime-cloud/robot_dispatcher`.replace(/\\/g, "/"),
    );
    expect(layout.robot_state_root).toBe(
      `${homeRoot}/workspaces/robot-runtime-cloud/robot_state`.replace(/\\/g, "/"),
    );
    expect(layout.runtime_entry_root).toBe(
      `${homeRoot}/workspaces/robot-runtime-cloud/runtime_entry`.replace(/\\/g, "/"),
    );
  });

  it("creates the robot runtime cloud scaffold and README", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-robot-runtime-cloud-init-"));
    tempRoots.push(homeRoot);

    const layout = await ensureRobotRuntimeCloudWorkspace(homeRoot);

    expect((await stat(layout.mqtt_bridge_root)).isDirectory()).toBe(true);
    expect((await stat(layout.robot_dispatcher_root)).isDirectory()).toBe(true);
    expect((await stat(layout.robot_state_root)).isDirectory()).toBe(true);
    expect((await stat(layout.runtime_entry_root)).isDirectory()).toBe(true);
    expect(await readFile(layout.readme_path, "utf8")).toContain("robot-runtime-cloud");
  });
});
