// PreToolUse(Edit|Write): 직접 수정하면 안 되는 파일을 막는다. 종료 코드 2가 차단이다.
import { readFileSync } from "node:fs";

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
// Windows 경로(\)도 같은 기준으로 본다.
const segments = (input?.file_path ?? "").split(/[\\/]/);
const name = segments.at(-1);

function block(message) {
  console.error(message);
  process.exit(2);
}

if (/^\.env(\..*)?$/i.test(name) && name !== ".env.example") {
  block(
    `비밀 값이 들어가는 ${name} 파일은 직접 수정하지 않는다. 사용자에게 값을 넣어 달라고 요청한다.`,
  );
}
if (name === "pnpm-lock.yaml") {
  block(
    "pnpm-lock.yaml은 직접 수정하지 않는다. pnpm add/remove/install로 바꾼다.",
  );
}
if (name === "AGENTS.md" && !segments.includes("node_modules")) {
  block(
    "AGENTS.md는 Next.js가 생성·관리하는 파일이다. 프로젝트 규칙은 CLAUDE.md에 쓴다.",
  );
}
