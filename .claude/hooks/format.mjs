// PostToolUse(Edit|Write): 수정한 파일에 Prettier를 적용한다. .prettierignore를 따른다.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const { tool_input: input, tool_response: response } = JSON.parse(
  readFileSync(0, "utf8"),
);
const file = response?.filePath ?? input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const prettier = path.join(root, "node_modules/prettier/bin/prettier.cjs");

// path.relative는 Windows의 \ 구분자와 대소문자 차이를 처리한다. 저장소 밖 파일은 건드리지 않는다.
const relative = file ? path.relative(root, file) : "..";
const isOutside = relative.startsWith("..") || path.isAbsolute(relative);

if (!isOutside && existsSync(file) && existsSync(prettier)) {
  const { status } = spawnSync(
    process.execPath,
    [prettier, "--write", "--ignore-unknown", "--log-level", "warn", file],
    { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
  );
  // 2는 Claude에게 오류로 전달된다. 포맷 실패는 작업을 막지 않고 사용자에게만 보이게 1로 끝낸다.
  process.exit(status === 0 ? 0 : 1);
}
