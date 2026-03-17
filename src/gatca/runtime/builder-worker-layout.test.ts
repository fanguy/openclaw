import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ensureBuilderWorkerWorkspace,
  resolveBuilderWorkerLayout,
} from "./builder-worker-layout.js";

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("builder worker workspace layout", () => {
  it("derives the builder workspace skeleton under opclaw_worker", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-builder-worker-layout-"));
    tempRoots.push(homeRoot);

    const layout = resolveBuilderWorkerLayout(homeRoot);

    expect(layout.root).toBe(`${homeRoot}/opclaw_worker`.replace(/\\/g, "/"));
    expect(layout.builder_core_root).toBe(
      `${homeRoot}/opclaw_worker/builder_core`.replace(/\\/g, "/"),
    );
    expect(layout.change_runner_root).toBe(
      `${homeRoot}/opclaw_worker/change_runner`.replace(/\\/g, "/"),
    );
    expect(layout.codex_interface_root).toBe(
      `${homeRoot}/opclaw_worker/codex_interface`.replace(/\\/g, "/"),
    );
    expect(layout.logs_root).toBe(`${homeRoot}/opclaw_worker/logs`.replace(/\\/g, "/"));
  });

  it("creates the builder workspace scaffold and README", async () => {
    const homeRoot = await mkdtemp(join(tmpdir(), "openclaw-builder-worker-init-"));
    tempRoots.push(homeRoot);

    const layout = await ensureBuilderWorkerWorkspace(homeRoot);

    expect((await stat(layout.builder_core_root)).isDirectory()).toBe(true);
    expect((await stat(layout.change_runner_root)).isDirectory()).toBe(true);
    expect((await stat(layout.codex_interface_root)).isDirectory()).toBe(true);
    expect((await stat(layout.logs_root)).isDirectory()).toBe(true);
    expect(await readFile(layout.readme_path, "utf8")).toContain("opclaw_worker");
  });
});
