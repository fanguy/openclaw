import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";

export type CloudRuntimeWorkspaceLayout = {
  home_root: string;
  worker_root: string;
  workspaces_root: string;
  openclaw_docker_root: string;
  // Kept for compatibility with callers that still refer to the runtime repo root explicitly.
  openclaw_repo_root: string;
  robot_runtime_cloud_root: string;
  backend_root: string;
  frontend_root: string;
};

export function resolveCloudRuntimeWorkspaceLayout(
  homeRoot = homedir(),
): CloudRuntimeWorkspaceLayout {
  const resolvedHomeRoot = resolve(homeRoot);
  const workspacesRoot = resolve(resolvedHomeRoot, "workspaces");
  const openClawDockerRoot = resolve(workspacesRoot, "openclaw-docker");

  return {
    home_root: resolvedHomeRoot,
    worker_root: resolve(resolvedHomeRoot, "opclaw_worker"),
    workspaces_root: workspacesRoot,
    openclaw_docker_root: openClawDockerRoot,
    openclaw_repo_root: openClawDockerRoot,
    robot_runtime_cloud_root: resolve(workspacesRoot, "robot-runtime-cloud"),
    backend_root: resolve(workspacesRoot, "backend"),
    frontend_root: resolve(workspacesRoot, "frontend"),
  };
}

export async function ensureCloudRuntimeWorkspaceLayout(
  homeRoot = homedir(),
): Promise<CloudRuntimeWorkspaceLayout> {
  const layout = resolveCloudRuntimeWorkspaceLayout(homeRoot);
  await mkdir(layout.workspaces_root, { recursive: true });
  await mkdir(layout.worker_root, { recursive: true });
  await mkdir(layout.openclaw_docker_root, { recursive: true });
  await mkdir(layout.robot_runtime_cloud_root, { recursive: true });
  await mkdir(layout.backend_root, { recursive: true });
  await mkdir(layout.frontend_root, { recursive: true });
  return layout;
}
