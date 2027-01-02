---
name: task
description: GitHub 이슈 번호로 moa 작업을 시작한다. 이슈를 읽고, develop에서 브랜치를 만들고, 참고 문서 섹션을 읽은 뒤 구현 계획을 보여주고 승인을 기다린다. "/task 2", "TASK-002 시작", "이슈 #5 작업하자"일 때 쓴다.
argument-hint: <이슈 번호>
---

# /task — 작업 시작

인자: 이슈 번호 `$ARGUMENTS` (예. `2`). 없으면 `gh issue list --repo dongwook98/moa --state open --label "type: task"`로 열린 작업을 보여주고 번호를 묻는다.

## 1. 이슈 읽기

```bash
gh issue view $ARGUMENTS --repo dongwook98/moa --json number,title,body,milestone,state
```

- 닫힌 이슈면 멈추고 알린다.
- 제목의 `[TASK-NNN]`에서 작업 번호를, 본문에서 왜·범위·완료 기준·참고를 얻는다.
- "참고"에 필요한 키·계정(Docker, OAuth, Gmail 앱 비밀번호 등)이 있으면 여기서 묻지 않는다. 5단계 계획의 "열린 질문"에 넣고, 없어도 진행 가능한 부분을 구분해 적는다.

## 2. 선행 작업 확인

`docs/TASKS.md`의 작업 순서와 열린 PR을 본다.

```bash
gh pr list --repo dongwook98/moa --state open --json number,title,headRefName
```

선행 작업이 `develop`에 머지되지 않았으면 기다릴지 병렬로 진행할지를 5단계 계획의 "열린 질문"에 넣는다(따로 멈춰 묻지 않는다). 다른 작업 브랜치 위에서 시작(stacked)하지 않는다(D44).

- 병렬로 가면 두 작업이 만나는 곳(타입, 파일 경로, 스키마)을 계획에 적는다. Prisma 스키마·마이그레이션은 한 작업만 바꾼다.
- 선행 작업이 머지되면 `develop`을 rebase해서 연결한다.

## 3. 브랜치 만들기

작업 트리가 깨끗한지 확인한 뒤 최신 `develop`에서 만든다. `main`은 릴리스 전용이고 다른 작업 브랜치도 출발점으로 쓰지 않는다. 작업마다 새 세션에서 시작한다.

```bash
git status --short
git fetch origin
git switch --no-track -c feat/task-NNN-<짧은-영문-슬러그> origin/develop
```

슬러그는 이슈 제목을 영어 2~3단어로 줄인다 (예. `feat/task-002-auth`, `feat/task-009-review`). 버그는 TASK 번호가 없으므로 이슈 번호를 넣는다 (예. `fix/75-demo-banner`). `/task-done`이 이 번호로 이슈를 찾는다.

`develop`으로 전환하지 않는다. 다른 워크트리가 `develop`을 쓰고 있으면 `git switch develop`이 실패한다.

## 4. 참고 문서 읽기

이슈 "참고"에 적힌 섹션만 읽는다. 문서 전체를 읽지 않는다.

- `TECH_SPEC §6.2` → `docs/TECH_SPEC.md`에서 해당 제목 아래만
- `API §4` → `docs/API.md`
- `SCREENS §5` → `docs/SCREENS.md`, 와이어프레임은 `SCREENS.md` 상단 링크
- `DESIGN §2.5` → `docs/DESIGN.md`
- `D11` → `docs/decisions.md`의 해당 항목

`CLAUDE.md`의 "반드시 지킬 것"은 항상 적용된다.

## 5. 계획 제시 후 승인 대기

아래 형식으로 짧게 보여주고 **승인을 받기 전에는 코드를 쓰지 않는다.** 이 작업에서 사용자 확인을 받는 곳은 여기 한 번이다(D73). 키·계정, 선행 작업, 문서에 없는 결정처럼 물어야 할 것은 모두 "열린 질문"에 모아 함께 묻는다.

```
TASK-NNN <제목> — feat/task-NNN-...

만들 것
1. <단계> → 검증: <테스트·확인 방법>
2. ...

먼저 쓸 테스트
- <service·유틸 단위 테스트, 통합 테스트>

문서와 다르게 가야 할 것 / 열린 질문
- <없으면 "없음">
```

- 로직(service, 집계, 날짜, 소유권, 409)은 테스트를 먼저 쓰는 단계로 계획한다.
- 문서와 충돌하거나 문서에 없는 결정이 필요하면 추측하지 말고 질문으로 올린다.
- 범위가 `docs/PRD.md` P0를 넘는 항목은 넣지 않는다.

## 구현 중 규칙

- 커밋은 의미 있는 단위마다, Conventional Commits (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`). 타입만 영어, 요약·본문은 한국어로 쓴다 (예. `feat: 복습 일정 API 추가`, `fix: 지연 복습 날짜 계산 수정`).
- 계약이 바뀌면 같은 커밋에서 `docs/API.md`를, 결정이 바뀌면 `docs/decisions.md`에 새 항목을 추가한다.
- 승인 뒤에는 멈추지 않고 이어서 간다: 구현 → (UI가 바뀌었으면) `/ui-check` → `/task-done`으로 PR까지 연다. 사용자가 따로 부르지 않아도 된다(D73).
- 중간에 멈추는 경우는 셋뿐이다. 그때는 무엇이 막혔는지와 선택지·추천을 함께 보여준다.
  - 계획에 없던 결정이 필요하다(문서와 충돌하거나 문서에 답이 없다).
  - 같은 verify 실패를 두 번 고쳐도 통과하지 않는다.
  - 리뷰의 차단 지적을 고치는 방법이 여러 가지라 고르기 어렵다.
