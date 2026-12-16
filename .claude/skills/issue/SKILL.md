---
name: issue
description: 새 moa 작업이나 버그를 GitHub 이슈로 만든다. 코드·문서를 조사해 이슈 템플릿 형식으로 초안을 쓰고, 결정이 필요한 점을 묻고, 확인을 받은 뒤 이슈를 만든다. 구현은 하지 않는다. "/issue", "이슈 만들어줘", "이슈부터 작성해서 제안"일 때 쓴다.
argument-hint: <만들 작업이나 버그 설명>
---

# /issue — 이슈 만들기

인자: 만들 작업이나 버그의 설명 `$ARGUMENTS`. 없으면 무엇을 이슈로 만들지 묻는다.

이 스킬은 이슈만 만든다. 브랜치를 만들거나 코드·문서를 고치지 않는다. 구현은 `/task <이슈 번호>`로 시작한다.

## 1. 종류와 중복 확인

- 새 기능·개선·정리는 작업 이슈(`.github/ISSUE_TEMPLATE/task.yml`), 잘못된 동작은 버그 이슈(`bug.yml`)로 만든다.
- 같은 내용의 열린 이슈나 `docs/TASKS.md` 항목이 있는지 먼저 본다. 있으면 새로 만들지 않고 알린다.

```bash
gh issue list --repo dongwook98/moa --state open --json number,title,labels
```

- 범위가 `docs/PRD.md` P0를 넘으면 만들지 말고 알린다.

## 2. 조사

초안은 추측이 아니라 지금 코드와 문서에서 확인한 사실로 쓴다.

- 관련 문서 섹션(`DESIGN`, `SCREENS`, `API`, `TECH_SPEC`, `decisions`)을 읽고 "참고 문서"에 적을 섹션을 고른다.
- 코드에서 범위를 센다(바꿀 파일·사용처 수, 문서와 코드가 어긋난 곳). 수치는 조사한 커밋과 함께 메모에 남긴다.
- 겹치는 열린 이슈·PR(같은 파일을 바꾸는 작업)이 있으면 메모에 머지 순서를 적는다.

## 3. 초안 작성

작업 이슈는 템플릿의 다섯 섹션을 모두 채운다. 본문은 `###` 제목을 쓴다(기존 이슈와 같은 형식).

```
### 목표        — 끝나면 무엇이 가능해지는지 한두 문장
### 할 일       — 체크리스트. 묶음이 여럿이면 굵은 소제목으로 나눈다
### 완료 기준   — 검증 가능한 조건. 마지막 줄은 "lint · typecheck · 관련 테스트 통과"
### 참고 문서   — 예. DESIGN §8, API §4, decisions D29
### 메모        — 조사 수치, 선행 작업, 필요한 키·계정, 결정 사항
```

- 제목: `[TASK-NNN] <한국어 요약>`. NNN은 `docs/TASKS.md`와 **닫힌 이슈까지 포함한** 이슈 제목에서 가장 큰 TASK 번호 + 1. 닫힌 이슈의 번호를 다시 쓰지 않는다.

```bash
gh issue list --repo dongwook98/moa --state all --search "TASK- in:title" --limit 200 --json number,title
```

- 라벨 `type: task`, 마일스톤은 작업이 속한 Phase(`gh api repos/dongwook98/moa/milestones`로 확인).
- 버그 이슈는 `bug.yml`의 항목(무슨 일, 기대한 동작, 재현 방법, 환경, 로그·스크린샷)을 채우고 제목은 `[버그] <요약>`, 라벨은 `type: bug`. TASK 번호는 붙이지 않고, 마일스톤은 지금 진행 중인 Phase에 붙인다.
- 초안은 scratchpad 파일로 저장해 둔다.

## 4. 결정할 것 묻기

문서에 답이 없거나 문서와 코드가 다르면 추측하지 않는다. 선택지와 추천을 붙여 사용자에게 묻는다. 답을 받으면 메모의 "결정:"과 할 일에 반영한다.

## 5. 확인 후 생성

초안 요약(제목, 라벨·마일스톤, 목표, 할 일 묶음, 완료 기준)을 보여주고 **이슈를 만들어도 되는지 확인을 받는다.** 확인 전에는 만들지 않는다.

```bash
gh issue create --repo dongwook98/moa --title "<제목>" --body-file <초안 파일> \
  --label "<type: task | type: bug>" --milestone "<마일스톤>"
```

만든 뒤 이슈 링크를 알리고, 다음 단계로 `/task <이슈 번호>`를 안내한다. `docs/TASKS.md` 항목은 작업 브랜치에서 추가한다(`/task-done` 5단계).
