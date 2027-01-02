---
name: task-done
description: moa 작업 브랜치를 마무리한다. pnpm verify, UI 확인, spec-reviewer 리뷰, TASKS.md 갱신을 거쳐 PR 템플릿을 채운 PR을 확인 없이 연다. 머지는 하지 않는다. /task 계획 승인 뒤 구현에 이어 자동으로 쓴다. "/task-done", "작업 끝났어 PR 올려줘"일 때 쓴다.
---

# /task-done — 작업 마무리

현재 브랜치에서 진행한다. `develop`이나 `main`이면 멈춘다.

사용자에게 확인을 받지 않고 끝까지 간다(D73). `/task` 계획 승인 뒤 구현에서 바로 이어 불러도 된다. 멈추는 경우는 `/task`의 "구현 중 규칙"에 적힌 셋뿐이다.

## 0. 컨텍스트 아끼기

구현한 세션에서 이어 돌면 메인 대화가 이미 길다. 출력이 큰 일은 서브에이전트에 맡기고 메인에는 결과만 남긴다(D70을 D73이 대체).

- 2단계 검증·수정 반복은 `coder` 에이전트에 맡긴다. 넘길 것: 브랜치, 이슈 번호, 실행할 명령(`pnpm verify`, 통합 테스트, E2E), "실패하면 고치고 다시 돌려 통과시켜라. 같은 실패를 두 번 고쳐도 안 되면 멈추고 원인을 보고하라". 받을 것: 통과 여부, 고친 파일과 이유.
- 3단계 `/ui-check`, 4단계 `spec-reviewer`는 이미 서브에이전트다.
- 메인에서는 명령 출력 전체를 읽지 않는다. 직접 돌릴 때는 실패 부분만 본다.

## 1. 작업 정보

브랜치 이름의 `task-NNN`(작업) 또는 `fix/<이슈 번호>-…`(버그)로 이슈를 찾는다. 이름에 번호가 없으면 대화에서 다룬 이슈 번호를 쓴다.

```bash
git branch --show-current
gh issue list --repo dongwook98/moa --state open --search "TASK-NNN in:title" --json number,title
gh issue view <번호> --repo dongwook98/moa --json title,body,labels,milestone
```

이슈의 "완료 기준"을 체크리스트로 삼는다.

## 2. 검증

```bash
pnpm verify
```

- 0단계대로 `coder` 에이전트가 돌린다. 실패하면 고치고 다시 돌린다. 실패를 남긴 채 PR을 열지 않는다.
- DB가 생긴 뒤(TASK-003~)에는 통합 테스트, TASK-015 뒤에는 E2E도 돌린다 — `CLAUDE.md` "명령어"를 따른다.
- 완료 기준을 하나씩 대조해 충족 여부와 근거(테스트 이름, 확인 방법)를 적어 둔다. 충족 못 한 항목은 숨기지 않고 PR 본문과 마지막 보고에 적는다.

## 3. UI 확인

`src/app`(`api` 제외)·`src/components`·`src/features`에서 화면에 보이는 코드(`.tsx`, `globals.css`)가 바뀌었으면 `/ui-check`를 실행한다. 찍은 스크린샷 파일 경로를 기록해 두고 6단계에서 올린다.

## 4. 리뷰

`spec-reviewer` 에이전트에 diff 범위(`origin/develop...HEAD`)와 이슈 번호만 넘긴다. 구현 의도나 결론은 넘기지 않는다.

- 차단(blocking) 지적은 고치고 2단계부터 다시 한다.
- 고치지 않기로 한 지적은 이유와 함께 PR "선택과 이유"에 남긴다.

## 5. 문서 갱신

- 버그 이슈는 `docs/TASKS.md` 항목이 없으므로 건너뛴다. 작업 이슈는 `docs/TASKS.md`에서 해당 TASK의 체크박스 중 완료한 것을 `[x]`로 바꾼다. `/issue`로 새로 만든 TASK라 항목이 없으면 이슈의 범위·완료 기준으로 항목을 추가한다(이슈 번호 함께).
- API 계약·결정이 바뀌었는데 문서가 안 바뀌었으면 지금 고친다.
- 별도 커밋: `docs: TASK-NNN TASKS 갱신`.

## 6. PR

push와 PR 생성은 확인 없이 한다(D73). PR은 머지 전까지 고치거나 닫을 수 있다.

```bash
git push -u origin HEAD
gh pr create --repo dongwook98/moa --base develop --title "<type>: <한국어 요약> (<TASK-NNN | 버그는 #이슈 번호>)" \
  --body-file <본문 파일> --label "<이슈의 type 라벨>" --milestone "<이슈의 마일스톤>"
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

CI가 실패하면 고쳐서 push하고 한 번 더 기다린다. 끝나면 PR 링크, CI 결과, 충족 못 한 완료 기준, PR에 남긴 고치지 않은 리뷰 지적을 짧게 보고한다.

## 하지 않는 것

- 머지 — 사용자가 요청할 때만, 매번 확인을 거쳐 `scripts/merge-pr.sh <PR 번호>`로 한다. 머지 후 develop CI 결과까지 보고한다.
- force push — 필요하면 사용자에게 요청한다.
