import { constants as fsConstants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  ensureOpenClawDockerWorkspace,
  resolveOpenClawDockerWorkspaceLayout,
} from "./openclaw-docker-layout.js";
import {
  ensureRobotRuntimeCloudWorkspace,
  resolveRobotRuntimeCloudLayout,
} from "./robot-runtime-cloud-layout.js";

export type RuntimeRepoRemoteConfig = {
  origin: string;
  upstream?: string;
};

export type RuntimeRepoOperationalization = {
  openclaw_docker: {
    root: string;
    remote_config_path: string;
    ci_workflow_path: string;
    operations_readme_path: string;
    remotes: RuntimeRepoRemoteConfig;
  };
  robot_runtime_cloud: {
    root: string;
    remote_config_path: string;
    ci_workflow_path: string;
    operations_readme_path: string;
    remotes: RuntimeRepoRemoteConfig;
  };
};

const OPENCLAW_DOCKER_REMOTES: RuntimeRepoRemoteConfig = {
  origin: "git@github.com:gatca/openclaw-docker.git",
  upstream: "https://github.com/openclaw/openclaw.git",
};

const ROBOT_RUNTIME_CLOUD_REMOTES: RuntimeRepoRemoteConfig = {
  origin: "git@github.com:gatca/robot-runtime-cloud.git",
};

function buildRuntimeSmokeWorkflow(repoName: "openclaw-docker" | "robot-runtime-cloud"): string {
  if (repoName === "openclaw-docker") {
    return `name: runtime-smoke

on:
  push:
  pull_request:

jobs:
  runtime-smoke:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec vitest run --config vitest.unit.config.ts src/gatca/runtime/dialog-agent-runtime.test.ts src/gatca/runtime/dialog-agent.runtime-entry.integration.test.ts src/gatca/runtime/reasoning-agent.runtime-entry.integration.test.ts src/gatca/runtime/skill-agent.runtime-entry.integration.test.ts
      - run: pnpm exec vitest run src/gateway/server-methods/chat-dialog-route.test.ts src/gateway/server-methods/chat.gatca-dialog-route.test.ts
      - run: pnpm build
`;
  }

  return `name: runtime-smoke

on:
  push:
  pull_request:

jobs:
  runtime-smoke:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: test -d mqtt_bridge
      - run: test -d robot_dispatcher
      - run: test -d robot_state
      - run: test -d runtime_entry
`;
}

function buildOperationsReadme(params: {
  repoName: "openclaw-docker" | "robot-runtime-cloud";
  remotes: RuntimeRepoRemoteConfig;
  ciWorkflowPath: string;
}): string {
  const upstreamLine = params.remotes.upstream
    ? `- upstream: ${params.remotes.upstream}
`
    : "";

  return `# ${params.repoName} operationalization

Git remotes:

- origin: ${params.remotes.origin}
${upstreamLine}CI baseline:

- workflow: ${params.ciWorkflowPath}

Operational notes:

- keep the runtime boundary contract-driven
- do not reintroduce monorepo path assumptions
- for ${params.repoName === "openclaw-docker" ? "openclaw-docker" : "robot-runtime-cloud"}, physical repo setup happens outside this OpenClaw repo
`;
}

async function writeFileIfMissing(filePath: string, contents: string): Promise<void> {
  try {
    await access(filePath, fsConstants.F_OK);
  } catch {
    await mkdir(resolve(filePath, ".."), { recursive: true });
    await writeFile(filePath, contents, "utf8");
  }
}

export function resolveRuntimeRepoOperationalization(
  homeRoot?: string,
): RuntimeRepoOperationalization {
  const openclawDocker = resolveOpenClawDockerWorkspaceLayout(homeRoot);
  const robotRuntimeCloud = resolveRobotRuntimeCloudLayout(homeRoot);

  return {
    openclaw_docker: {
      root: openclawDocker.root,
      remote_config_path: resolve(openclawDocker.root, ".runtime-remotes.json"),
      ci_workflow_path: resolve(openclawDocker.root, ".github", "workflows", "runtime-smoke.yml"),
      operations_readme_path: resolve(openclawDocker.root, "REPO_OPERATIONS.md"),
      remotes: OPENCLAW_DOCKER_REMOTES,
    },
    robot_runtime_cloud: {
      root: robotRuntimeCloud.root,
      remote_config_path: resolve(robotRuntimeCloud.root, ".runtime-remotes.json"),
      ci_workflow_path: resolve(
        robotRuntimeCloud.root,
        ".github",
        "workflows",
        "runtime-smoke.yml",
      ),
      operations_readme_path: resolve(robotRuntimeCloud.root, "REPO_OPERATIONS.md"),
      remotes: ROBOT_RUNTIME_CLOUD_REMOTES,
    },
  };
}

export async function ensureRuntimeRepoOperationalization(
  homeRoot?: string,
): Promise<RuntimeRepoOperationalization> {
  await ensureOpenClawDockerWorkspace(homeRoot);
  await ensureRobotRuntimeCloudWorkspace(homeRoot);

  const layout = resolveRuntimeRepoOperationalization(homeRoot);

  await writeFileIfMissing(
    layout.openclaw_docker.remote_config_path,
    `${JSON.stringify(layout.openclaw_docker.remotes, null, 2)}\n`,
  );
  await writeFileIfMissing(
    layout.openclaw_docker.ci_workflow_path,
    buildRuntimeSmokeWorkflow("openclaw-docker"),
  );
  await writeFileIfMissing(
    layout.openclaw_docker.operations_readme_path,
    buildOperationsReadme({
      repoName: "openclaw-docker",
      remotes: layout.openclaw_docker.remotes,
      ciWorkflowPath: ".github/workflows/runtime-smoke.yml",
    }),
  );

  await writeFileIfMissing(
    layout.robot_runtime_cloud.remote_config_path,
    `${JSON.stringify(layout.robot_runtime_cloud.remotes, null, 2)}\n`,
  );
  await writeFileIfMissing(
    layout.robot_runtime_cloud.ci_workflow_path,
    buildRuntimeSmokeWorkflow("robot-runtime-cloud"),
  );
  await writeFileIfMissing(
    layout.robot_runtime_cloud.operations_readme_path,
    buildOperationsReadme({
      repoName: "robot-runtime-cloud",
      remotes: layout.robot_runtime_cloud.remotes,
      ciWorkflowPath: ".github/workflows/runtime-smoke.yml",
    }),
  );

  return layout;
}
