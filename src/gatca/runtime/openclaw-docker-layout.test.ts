import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ensureOpenClawDockerWorkspace,
  resolveOpenClawDockerWorkspaceLayout,
} from "./openclaw-docker-layout.js";

describe("openclaw docker workspace layout", () => {
  it("resolves the expected workspace paths", () => {
    const homeRoot = "/tmp/gatca-home";

    expect(resolveOpenClawDockerWorkspaceLayout(homeRoot)).toEqual({
      root: `${homeRoot}/workspaces/openclaw-docker`.replace(/\\/g, "/"),
      repo_root: `${homeRoot}/workspaces/openclaw-docker`.replace(/\\/g, "/"),
      dockerfile_path: `${homeRoot}/workspaces/openclaw-docker/Dockerfile`.replace(/\\/g, "/"),
      compose_path: `${homeRoot}/workspaces/openclaw-docker/docker-compose.yml`.replace(/\\/g, "/"),
      readme_path: `${homeRoot}/workspaces/openclaw-docker/README.md`.replace(/\\/g, "/"),
    });
  });

  it("creates the docker workspace scaffold files", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "gatca-docker-layout-"));
    const layout = await ensureOpenClawDockerWorkspace(homeRoot);

    const [dockerfile, composeFile, readme] = await Promise.all([
      readFile(layout.dockerfile_path, "utf8"),
      readFile(layout.compose_path, "utf8"),
      readFile(layout.readme_path, "utf8"),
    ]);

    expect(dockerfile).toContain("FROM node:22-bookworm");
    expect(dockerfile).toContain("RUN pnpm build");
    expect(dockerfile).toContain('CMD ["node", "dist/index.js", "gateway"');

    expect(composeFile).toContain("openclaw-runtime:");
    expect(composeFile).toContain("${HOME}/.openclaw:/root/.openclaw");
    expect(composeFile).toContain(".:/workspace/openclaw-docker");
    expect(composeFile).toContain('"18789:18789"');

    expect(readme).toContain("host the OpenClaw runtime container");
    expect(readme).toContain("use");
    expect(readme).toContain(layout.root);
  });
});
