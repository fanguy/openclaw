import { constants as fsConstants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  ensureCloudRuntimeWorkspaceLayout,
  resolveCloudRuntimeWorkspaceLayout,
} from "./workspace-layout.js";

export type BuilderWorkerLayout = {
  root: string;
  builder_core_root: string;
  change_runner_root: string;
  codex_interface_root: string;
  logs_root: string;
  readme_path: string;
};

function buildBuilderWorkerReadme(layout: BuilderWorkerLayout, workspacesRoot: string): string {
  return `# opclaw_worker

Purpose:

- OpenSpec change execution
- change automation
- Codex interface bootstrap
- development workflow control

Workspace layout:

- builder_core/
- change_runner/
- codex_interface/
- logs/

Connected workspaces:

- ${workspacesRoot}/openclaw-docker
- ${workspacesRoot}/robot-runtime-cloud
- ${workspacesRoot}/backend
- ${workspacesRoot}/frontend

Boundary:

- This builder workspace is a scaffold only.
- It must not assume deployment authority or production runtime ownership.
`;
}

export function resolveBuilderWorkerLayout(homeRoot?: string): BuilderWorkerLayout {
  const workspaceLayout = resolveCloudRuntimeWorkspaceLayout(homeRoot);
  const root = workspaceLayout.worker_root;

  return {
    root,
    builder_core_root: resolve(root, "builder_core"),
    change_runner_root: resolve(root, "change_runner"),
    codex_interface_root: resolve(root, "codex_interface"),
    logs_root: resolve(root, "logs"),
    readme_path: resolve(root, "README.md"),
  };
}

export async function ensureBuilderWorkerWorkspace(
  homeRoot?: string,
): Promise<BuilderWorkerLayout> {
  const workspaceLayout = await ensureCloudRuntimeWorkspaceLayout(homeRoot);
  const layout = resolveBuilderWorkerLayout(homeRoot);

  await mkdir(layout.root, { recursive: true });
  await mkdir(layout.builder_core_root, { recursive: true });
  await mkdir(layout.change_runner_root, { recursive: true });
  await mkdir(layout.codex_interface_root, { recursive: true });
  await mkdir(layout.logs_root, { recursive: true });

  try {
    await access(layout.readme_path, fsConstants.F_OK);
  } catch {
    await writeFile(
      layout.readme_path,
      buildBuilderWorkerReadme(layout, workspaceLayout.workspaces_root),
      "utf8",
    );
  }

  return layout;
}
