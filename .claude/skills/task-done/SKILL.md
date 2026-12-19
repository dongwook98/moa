---
name: task-done
description: moa 작업 브랜치를 마무리한다. pnpm verify, UI 확인, spec-reviewer 리뷰, TASKS.md 갱신을 거쳐 PR 템플릿을 채운 PR을 연다. 머지는 하지 않는다. "/task-done", "작업 끝났어 PR 올려줘"일 때 쓴다.
---

# /task-done — 작업 마무리

현재 브랜치에서 진행한다. `develop`이나 `main`이면 멈춘다.

## 0. 컨텍스트 정리

이 세션에서 구현을 했고 대화가 아직 compact되지 않았으면(compact 요약으로 시작하지 않으면) 여기서 멈춘다. 구현 기록이 쌓인 컨텍스트 위에서 검증·리뷰·PR을 돌리면 호출마다 그 기록을 다시 읽어 토큰이 커진다(D70). 스킬은 `/compact`를 직접 실행할 수 없으니, 사용자에게 아래 명령을 실행한 뒤 `/task-done`을 다시 불러 달라고 요청한다.

```
/compact /task-done 준비. 남길 것: 이슈 번호와 브랜치, 완료 기준별 충족 근거(테스트 이름·확인 방법), 바꾼 파일 목록, 내린 결정과 문서와 다르게 간 것, 남은 질문, /ui-check 결과와 스크린샷 경로. 코드 내용과 명령 출력은 남기지 않는다.
```

새 세션이거나 이미 compact했으면 1단계로 간다.

## 1. 작업 정보

브랜치 이름의 `task-NNN`으로 이슈를 찾는다.

```bash
git branch --show-current
gh issue list --repo dongwook98/moa --state open --search "TASK-NNN in:title" --json number,title
gh issue view <번호> --repo dongwook98/moa --json body
```

이슈의 "완료 기준"을 체크리스트로 삼는다.

## 2. 검증

```bash
pnpm verify
```

- 실패하면 고치고 다시 돌린다. 실패를 남긴 채 PR을 열지 않는다.
- DB가 생긴 뒤(TASK-003~)에는 통합 테스트, TASK-015 뒤에는 E2E도 돌린다 — `CLAUDE.md` "명령어"를 따른다.
- 완료 기준을 하나씩 대조해 충족 여부와 근거(테스트 이름, 확인 방법)를 적어 둔다. 충족 못 한 항목은 숨기지 않고 사용자에게 알린다.

## 3. UI 확인

`src/app` 또는 `src/components`가 바뀌었으면 `/ui-check`를 실행한다. 찍은 스크린샷 파일 경로를 기록해 두고 6단계에서 올린다.

## 4. 리뷰

`spec-reviewer` 에이전트에 diff 범위(`develop...HEAD`)와 이슈 번호만 넘긴다. 구현 의도나 결론은 넘기지 않는다.

- 차단(blocking) 지적은 고치고 2단계부터 다시 한다.
- 고치지 않기로 한 지적은 이유와 함께 PR "선택과 이유"에 남긴다.

## 5. 문서 갱신

- `docs/TASKS.md`에서 해당 TASK의 체크박스 중 완료한 것을 `[x]`로 바꾼다. `/issue`로 새로 만든 TASK라 항목이 없으면 이슈의 범위·완료 기준으로 항목을 추가한다(이슈 번호 함께).
- API 계약·결정이 바뀌었는데 문서가 안 바뀌었으면 지금 고친다.
- 별도 커밋: `docs: TASK-NNN TASKS 갱신`.

## 6. PR

push와 PR 생성은 사용자에게 한 번 확인받은 뒤 한다.

```bash
git push -u origin HEAD
gh pr create --repo dongwook98/moa --base develop --title "<type>: <한국어 요약> (TASK-NNN)" \
  --body-file <본문 파일> --label "type: task" --milestone "<이슈의 마일스톤>"
```

본문은 `.github/pull_request_template.md`의 모든 섹션을 채운다.

- `Closes #<이슈 번호>`
- 왜(의도 1~3줄), 어떻게(핵심 구현 3~5줄), 선택과 이유(표: 선택·대안·근거), 문제 해결(있을 때만: 문제 → 원인 → 해결 → 결과), 검증(테스트 수·CI·스크린샷)
- 검증에는 lint·typecheck·테스트 결과와 함께 `CLAUDE.md` "반드시 지킬 것"(소유권 404, 토큰 색, 로그 개인정보, 문서 갱신) 중 해당하는 것을 확인했다고 적는다
- PR 제목은 타입만 영어, 요약은 한국어로 쓴다 (예. `feat: 복습 화면 추가 (TASK-009)`). squash 머지 커밋 제목이 된다.
- 스크린샷: `scripts/upload-screenshots.sh task-NNN <png 파일...>`로 `pr-screenshots` 브랜치에 올리고, 출력된 URL을 `<img src="..." width="...">`로 검증 섹션의 라이트·다크 표에 넣는다 (모바일 260, 데스크톱 420). 로컬 경로만 적고 끝내지 않는다
- 끝에 Claude Code 생성 표시

PR을 연 뒤 CI가 끝날 때까지 기다려 결과를 확인한다. Bash `run_in_background`로 아래 명령을 한 번만 띄우고 완료 알림을 기다린다. `sleep`으로 반복 확인하지 않는다(확인할 때마다 컨텍스트 전체를 다시 읽기 때문이다).

```bash
sleep 15; gh pr checks <PR 번호> --repo dongwook98/moa --watch --fail-fast > /dev/null 2>&1; gh pr checks <PR 번호> --repo dongwook98/moa
```

앞의 `sleep 15`는 PR을 막 열어 체크가 아직 등록되지 않은 경우를 위한 것이다. `--watch`의 중간 출력은 버리고 마지막 결과만 본다.

## 하지 않는 것

- 머지 — 사용자가 요청할 때만, 매번 확인을 거쳐 `scripts/merge-pr.sh <PR 번호>`로 한다. 머지 후 develop CI 결과까지 보고한다.
- force push — 필요하면 사용자에게 요청한다.
