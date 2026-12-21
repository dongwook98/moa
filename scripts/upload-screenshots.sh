#!/usr/bin/env bash
# PR 스크린샷을 pr-screenshots 브랜치(orphan)에 올리고, PR 본문에 붙일 마크다운 이미지 링크를 출력한다.
# URL은 커밋 SHA로 고정해 나중에 같은 이름을 덮어써도 바뀌지 않는다.
# 사용법: scripts/upload-screenshots.sh <폴더 이름(예. task-009)> <png 파일...>
set -euo pipefail

REPO="dongwook98/moa"
BRANCH="pr-screenshots"
dir="${1:?사용법: scripts/upload-screenshots.sh <폴더 이름> <png 파일...>}"
shift
(($#)) || { echo "올릴 파일이 없어요." >&2; exit 1; }

files=()
for f in "$@"; do
  [[ -f "$f" ]] || { echo "파일이 없어요: $f" >&2; exit 1; }
  files+=("$(cd "$(dirname "$f")" && pwd)/$(basename "$f")")
done

tmp=$(mktemp -d)
tmp_branch="$BRANCH-upload-$$"
cleanup() {
  git worktree remove --force "$tmp" >/dev/null 2>&1 || true
  git branch -D "$tmp_branch" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if git fetch -q origin "$BRANCH" 2>/dev/null; then
  git worktree add -q -b "$tmp_branch" "$tmp" FETCH_HEAD
else
  git worktree add -q --detach "$tmp"
  git -C "$tmp" checkout -q --orphan "$tmp_branch"
  git -C "$tmp" rm -rfq .
fi

mkdir -p "$tmp/$dir"
cp "${files[@]}" "$tmp/$dir/"
git -C "$tmp" add "$dir"
if git -C "$tmp" diff --cached --quiet; then
  echo "바뀐 파일이 없어 기존 커밋을 씁니다." >&2
else
  git -C "$tmp" commit -q -m "chore: $dir 스크린샷 추가"
  git -C "$tmp" push -q origin "HEAD:refs/heads/$BRANCH"
fi

sha=$(git -C "$tmp" rev-parse HEAD)
for f in "${files[@]}"; do
  name=$(basename "$f")
  echo "![${name%.png}](https://raw.githubusercontent.com/$REPO/$sha/$dir/$name)"
done
