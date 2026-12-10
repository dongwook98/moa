#!/usr/bin/env bash
# PostToolUse(Edit|Write): 수정한 파일에 Prettier를 적용한다. .prettierignore를 따른다.
f=$(jq -r '.tool_response.filePath // .tool_input.file_path // empty')
[ -z "$f" ] || [ ! -f "$f" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-$(pwd)}" || exit 0
case "$f" in "$PWD"/*) ;; *) exit 0 ;; esac
pnpm exec prettier --write --ignore-unknown --log-level warn "$f"
