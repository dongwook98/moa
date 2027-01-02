import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = process.cwd();

function runHook(name: string, filePath: string) {
  return spawnSync(process.execPath, [path.join(ROOT, ".claude/hooks", name)], {
    input: JSON.stringify({ tool_input: { file_path: filePath } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT },
    encoding: "utf8",
  });
}

describe("protect-files 훅", () => {
  it.each([
    "C:\\work\\moa\\.env",
    "C:/work/moa/.env.local",
    "/work/moa/.env.production",
    "C:\\work\\moa\\pnpm-lock.yaml",
    "/work/moa/pnpm-lock.yaml",
    "C:\\work\\moa\\AGENTS.md",
  ])("%s 수정을 막는다", (filePath) => {
    const result = runHook("protect-files.mjs", filePath);
    expect(result.status).toBe(2);
    expect(result.stderr).not.toBe("");
  });

  it.each([
    "C:\\work\\moa\\.env.example",
    "/work/moa/.env.example",
    "C:\\work\\moa\\node_modules\\next\\AGENTS.md",
    "/work/moa/src/env.ts",
  ])("%s 수정은 통과시킨다", (filePath) => {
    expect(runHook("protect-files.mjs", filePath).status).toBe(0);
  });
});

describe("format 훅", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
  });

  function unformattedFile(parent: string) {
    const dir = mkdtempSync(path.join(parent, "moa-hook-"));
    dirs.push(dir);
    const file = path.join(dir, "sample.ts");
    writeFileSync(file, "const a   =  1");
    return file;
  }

  // file은 운영체제의 구분자를 쓴다. Windows에서는 \ 경로를 확인하게 된다.
  it("저장소 안 파일에 Prettier를 적용한다", () => {
    const file = unformattedFile(path.join(ROOT, "scripts"));
    expect(runHook("format.mjs", file).status).toBe(0);
    expect(readFileSync(file, "utf8")).toBe("const a = 1;\n");
  });

  it("저장소 밖 파일은 건드리지 않는다", () => {
    const file = unformattedFile(tmpdir());
    expect(runHook("format.mjs", file).status).toBe(0);
    expect(readFileSync(file, "utf8")).toBe("const a   =  1");
  });
});
