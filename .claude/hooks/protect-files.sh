#!/usr/bin/env bash
# PreToolUse(Edit|Write): 직접 수정하면 안 되는 파일을 막는다.
f=$(jq -r '.tool_input.file_path // empty')
[ -z "$f" ] && exit 0
name=$(basename "$f")
case "$name" in
  .env.example) exit 0 ;;
  .env | .env.*)
    echo "비밀 값이 들어가는 $name 파일은 직접 수정하지 않는다. 사용자에게 값을 넣어 달라고 요청한다." >&2
    exit 2 ;;
  pnpm-lock.yaml)
    echo "pnpm-lock.yaml은 직접 수정하지 않는다. pnpm add/remove/install로 바꾼다." >&2
    exit 2 ;;
  AGENTS.md)
    case "$f" in
      */node_modules/*) ;;
      *)
        echo "AGENTS.md는 Next.js가 생성·관리하는 파일이다. 프로젝트 규칙은 CLAUDE.md에 쓴다." >&2
        exit 2 ;;
    esac ;;
esac
exit 0
