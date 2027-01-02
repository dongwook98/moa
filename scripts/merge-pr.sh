#!/usr/bin/env bash
# 기능 PR을 develop에 squash 머지하고, 머지 후 develop CI 결과까지 확인한다 (docs/decisions.md D44).
# 사용법: scripts/merge-pr.sh <PR 번호>
set -euo pipefail

REPO="dongwook98/moa"
PR="${1:?사용법: scripts/merge-pr.sh <PR 번호>}"

base=$(gh pr view "$PR" --repo "$REPO" --json baseRefName -q .baseRefName)
if [[ "$base" != "develop" ]]; then
  echo "PR #$PR의 base가 develop이 아니에요($base). 릴리스 PR은 merge commit으로 직접 머지하세요." >&2
  exit 1
fi

echo "▶ PR #$PR 체크 확인"
gh pr checks "$PR" --repo "$REPO" --watch --fail-fast

echo "▶ squash 머지"
gh pr merge "$PR" --repo "$REPO" --squash --delete-branch

sha=$(gh pr view "$PR" --repo "$REPO" --json mergeCommit -q .mergeCommit.oid)
echo "▶ develop CI 대기 (${sha:0:7})"
run_id=""
for _ in $(seq 1 30); do
  run_id=$(gh run list --repo "$REPO" --branch develop --event push --commit "$sha" \
    --json databaseId -q '.[0].databaseId')
  [[ -n "$run_id" ]] && break
  sleep 5
done
if [[ -z "$run_id" ]]; then
  echo "develop CI 실행을 찾지 못했어요. Actions 탭을 확인하세요." >&2
  exit 1
fi

if gh run watch "$run_id" --repo "$REPO" --exit-status; then
  echo "✅ PR #$PR 머지 후 develop CI 통과"
else
  echo "❌ PR #$PR 머지 후 develop CI 실패: gh run view $run_id --repo $REPO --log-failed" >&2
  exit 1
fi
