import { constants as fsConstants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  ensureCloudRuntimeWorkspaceLayout,
  resolveCloudRuntimeWorkspaceLayout,
} from "./workspace-layout.js";

export type RobotRuntimeCloudLayout = {
  root: string;
  mqtt_bridge_root: string;
  robot_dispatcher_root: string;
  robot_state_root: string;
  runtime_entry_root: string;
  readme_path: string;
};

function buildRobotRuntimeCloudReadme(layout: RobotRuntimeCloudLayout): string {
  return `# robot-runtime-cloud

Purpose:

- MQTT bridge
- robot command dispatcher
- robot state synchronization
- runtime orchestration entry

Workspace layout:

- mqtt_bridge/
- robot_dispatcher/
- robot_state/
- runtime_entry/

Boundary:

- This workspace is the target extraction point for robot runtime cloud code.
- OpenClaw runtime should interact with it through stable contracts and workspace boundaries.
- This scaffold is created by the OpenClaw workspace bootstrap flow.

Paths:

- root: ${layout.root}
- readme: ${layout.readme_path}
`;
}

export function resolveRobotRuntimeCloudLayout(homeRoot?: string): RobotRuntimeCloudLayout {
  const workspaceLayout = resolveCloudRuntimeWorkspaceLayout(homeRoot);
  const root = workspaceLayout.robot_runtime_cloud_root;

  return {
    root,
    mqtt_bridge_root: resolve(root, "mqtt_bridge"),
    robot_dispatcher_root: resolve(root, "robot_dispatcher"),
    robot_state_root: resolve(root, "robot_state"),
    runtime_entry_root: resolve(root, "runtime_entry"),
    readme_path: resolve(root, "README.md"),
  };
}

export async function ensureRobotRuntimeCloudWorkspace(
  homeRoot?: string,
): Promise<RobotRuntimeCloudLayout> {
  await ensureCloudRuntimeWorkspaceLayout(homeRoot);
  const layout = resolveRobotRuntimeCloudLayout(homeRoot);

  await mkdir(layout.root, { recursive: true });
  await mkdir(layout.mqtt_bridge_root, { recursive: true });
  await mkdir(layout.robot_dispatcher_root, { recursive: true });
  await mkdir(layout.robot_state_root, { recursive: true });
  await mkdir(layout.runtime_entry_root, { recursive: true });

  try {
    await access(layout.readme_path, fsConstants.F_OK);
  } catch {
    await writeFile(layout.readme_path, buildRobotRuntimeCloudReadme(layout), "utf8");
  }

  return layout;
}
