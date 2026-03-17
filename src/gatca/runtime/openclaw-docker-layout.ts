import { constants as fsConstants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  OPENCLAW_RUNTIME_ENDPOINT_PORT,
  OPENCLAW_RUNTIME_HEALTHCHECK_PATH,
} from "./interface-boundary.js";
import {
  ensureCloudRuntimeWorkspaceLayout,
  resolveCloudRuntimeWorkspaceLayout,
} from "./workspace-layout.js";

export type OpenClawDockerWorkspaceLayout = {
  root: string;
  repo_root: string;
  dockerfile_path: string;
  compose_path: string;
  readme_path: string;
};

function buildOpenClawDockerReadme(layout: OpenClawDockerWorkspaceLayout): string {
  return `# openclaw-docker

Purpose:

- host the OpenClaw runtime container
- build a repo-local hosted runtime image
- expose the gateway on port ${OPENCLAW_RUNTIME_ENDPOINT_PORT}
- mount persistent runtime state from ~/.openclaw

Workspace layout:

- repository root
- Dockerfile
- docker-compose.yml

Usage:

- use ${layout.root} as the OpenClaw runtime repository root
- run docker compose up --build from ${layout.root}

Boundary:

- This workspace is a cloud-host runtime scaffold.
- Hosted agents continue to live in agents/ inside the runtime repository root.
- Production orchestration is out of scope for this scaffold.
`;
}

function buildOpenClawDockerfile(): string {
  return `FROM node:22-bookworm

RUN curl -fsSL https://bun.sh/install | bash
ENV PATH="/root/.bun/bin:\${PATH}"

RUN corepack enable

WORKDIR /app

COPY . ./

RUN pnpm install --frozen-lockfile
RUN pnpm build
RUN pnpm ui:build

ENV NODE_ENV=production

EXPOSE ${OPENCLAW_RUNTIME_ENDPOINT_PORT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \\
  CMD node -e "fetch('http://127.0.0.1:${OPENCLAW_RUNTIME_ENDPOINT_PORT}${OPENCLAW_RUNTIME_HEALTHCHECK_PATH}').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js", "gateway", "--bind", "lan", "--port", "${OPENCLAW_RUNTIME_ENDPOINT_PORT}", "--allow-unconfigured"]
`;
}

function buildOpenClawComposeFile(): string {
  return `services:
  openclaw-runtime:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: openclaw-runtime
    restart: unless-stopped
    environment:
      HOME: /root
      OPENCLAW_GATEWAY_PORT: "${OPENCLAW_RUNTIME_ENDPOINT_PORT}"
      OPENCLAW_GATCA_DIALOG_AGENT_ROUTE: \${OPENCLAW_GATCA_DIALOG_AGENT_ROUTE:-1}
    volumes:
      - \${HOME}/.openclaw:/root/.openclaw
      - .:/workspace/openclaw-docker
    ports:
      - "${OPENCLAW_RUNTIME_ENDPOINT_PORT}:${OPENCLAW_RUNTIME_ENDPOINT_PORT}"
    command:
      [
        "node",
        "dist/index.js",
        "gateway",
        "--bind",
        "lan",
        "--port",
        "${OPENCLAW_RUNTIME_ENDPOINT_PORT}",
        "--allow-unconfigured",
      ]
    healthcheck:
      test:
        [
          "CMD",
          "node",
          "-e",
          "fetch('http://127.0.0.1:${OPENCLAW_RUNTIME_ENDPOINT_PORT}${OPENCLAW_RUNTIME_HEALTHCHECK_PATH}').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))",
        ]
      interval: 30s
      timeout: 5s
      retries: 5
      start_period: 20s
`;
}

async function writeFileIfMissing(filePath: string, contents: string): Promise<void> {
  try {
    await access(filePath, fsConstants.F_OK);
  } catch {
    await writeFile(filePath, contents, "utf8");
  }
}

export function resolveOpenClawDockerWorkspaceLayout(
  homeRoot?: string,
): OpenClawDockerWorkspaceLayout {
  const workspaceLayout = resolveCloudRuntimeWorkspaceLayout(homeRoot);
  const root = workspaceLayout.openclaw_docker_root;

  return {
    root,
    repo_root: workspaceLayout.openclaw_repo_root,
    dockerfile_path: resolve(root, "Dockerfile"),
    compose_path: resolve(root, "docker-compose.yml"),
    readme_path: resolve(root, "README.md"),
  };
}

export async function ensureOpenClawDockerWorkspace(
  homeRoot?: string,
): Promise<OpenClawDockerWorkspaceLayout> {
  await ensureCloudRuntimeWorkspaceLayout(homeRoot);
  const layout = resolveOpenClawDockerWorkspaceLayout(homeRoot);

  await mkdir(layout.root, { recursive: true });

  await writeFileIfMissing(layout.readme_path, buildOpenClawDockerReadme(layout));
  await writeFileIfMissing(layout.dockerfile_path, buildOpenClawDockerfile());
  await writeFileIfMissing(layout.compose_path, buildOpenClawComposeFile());

  return layout;
}
