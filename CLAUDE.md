# moa

학습 기록 → 복습 → 분석을 돕는 개인 학습 다이어리. 1차 목적은 포트폴리오.

## 문서 (작업 전 해당 문서를 먼저 읽는다)

- `docs/PRD.md` — 범위(P0/P1)와 완료 기준
- `docs/TECH_SPEC.md` — 스택, 데이터 모델, 캐싱·저장·분석 규칙
- `docs/API.md` — Route Handler 계약, 오류 형식, query key·무효화
- `docs/DESIGN.md` — 디자인 토큰, 컴포넌트, 마스코트 규칙
- `docs/SCREENS.md` — 화면별 구성과 상태
- `docs/CONVENTIONS.md` — 코드 관례: 계층·이름·폴더·데이터 요청·화면 상태·컴포넌트 분리·테스트 작성
- `docs/TASKS.md` — 작업 순서와 완료 기준
- `docs/decisions.md` — 결정 근거. 결정을 바꾸면 여기에 새 항목 추가
- `docs/MANUAL_CHECKLIST.md` — 자동 테스트 밖의 수동 확인 항목(OAuth, 재설정 메일, 한글 IME)

## 반드시 지킬 것

- **소유권:** repository·service 함수는 `userId`를 필수 인자로 받고 모든 쿼리 조건에 넣는다. 타인 리소스는 404. RLS에 기대지 않는다.
- **데이터 흐름:** Server Actions를 쓰지 않는다. 변경은 Route Handler + `useMutation`. 서버 컴포넌트는 service를 직접 호출해 prefetch하고, 자기 API로 HTTP 요청하지 않는다.
- **API 계약:** 오류 형식·상태 코드·무효화는 `docs/API.md`를 따른다. 계약을 바꾸면 문서도 같은 커밋에서 고친다.
- **날짜:** "오늘"과 기간 경계는 `lib/dates`의 `timeZone` 인자 유틸에 `APP_TIMEZONE`(`Asia/Seoul`)을 넘겨 계산한다. `new Date()`의 서버 로컬 날짜를 직접 쓰지 않는다.
- **스타일:** 색은 디자인 토큰(CSS 변수)만 쓴다. 컴포넌트에 hex를 직접 쓰지 않는다. 분야 색은 토큰 키로 저장한다.
- **마스코트:** `<Mascot>` 컴포넌트로만, `DESIGN.md` §6의 자리에서만 쓴다.
- **개인정보:** 로그와 오류 메시지에 학습 기록 본문·메모를 넣지 않는다.
- **범위:** `PRD.md`의 P0 밖 기능(자동 저장, 이메일 알림 등)을 추가하지 않는다.
- **TypeScript:** strict 유지, `any` 금지.

## 완료 조건

lint, typecheck, 관련 테스트(unit·integration·E2E)가 통과해야 완료로 본다. 통합 테스트는 Docker Postgres로 돌리고 Prisma를 mock하지 않는다.

## 명령어

pnpm 사용. Node 22(`pnpm-workspace.yaml`의 `useNodeVersion`).

```bash
pnpm verify         # lint + typecheck + format:check + test (CI와 같음)
pnpm db:up          # Docker Postgres 시작 (호스트 포트 5433, moa·moa_test DB)
pnpm db:migrate     # prisma migrate dev
pnpm db:seed        # 테스트 계정을 오늘 기준 시드 상태로 리셋
pnpm test:integration  # 통합 테스트 (워크트리별 DB moa_test_<해시>를 자동 생성, 워크트리끼리 동시 실행 가능)
pnpm db:test:prune  # 없어진 워크트리의 통합 테스트 DB 삭제
pnpm test:e2e       # Playwright E2E (next dev :3100 + moa_test, 다른 워크트리의 E2E와 동시에 돌리지 않는다)
```

처음 설정: `cp .env.example .env` 후 `BETTER_AUTH_SECRET`을 채운다. Gmail SMTP 키(`SMTP_USER`·`SMTP_PASSWORD`)가 없으면 개발 중 메일 링크는 서버 콘솔에 찍힌다. E2E는 처음 한 번 `pnpm exec playwright install chromium`이 필요하다.

Windows: Docker Desktop(`winget install Docker.DockerDesktop`, WSL2)을 설치·실행한 뒤 `pnpm db:up` → `pnpm db:migrate`. 줄바꿈은 `.gitattributes`가 LF로 고정한다. 이 설정 전에 받은 체크아웃은 `git rm --cached -r . && git reset --hard`로 한 번 정규화한다(커밋 안 한 변경이 없을 때만). `/ui-check`가 쓰는 Playwright MCP는 `.mcp.json`에 있다. 처음엔 승인 대기(`claude mcp list`에 "Pending approval")라서 터미널 `claude`에서 승인하거나 `claude mcp add playwright -s local -- npx -y @playwright/mcp@0.0.88`로 등록한 뒤 Claude Code를 새로 시작한다. T3 Code에서는 Claude Code 설정 대신 T3의 프로젝트 MCP 설정에 같은 명령을 등록해야 에이전트가 받는다.

## 작업 흐름

이슈 1개 = 브랜치 1개 = PR 1개 = 세션 1개. 브랜치는 항상 최신 `develop`에서 만들고, 다른 작업 브랜치 위에 쌓지 않는다(D44).

머지는 사용자가 요청할 때만, 매번 확인을 거쳐 `scripts/merge-pr.sh <PR 번호>`로 한다. PR 체크 확인 → squash 머지 → 머지 후 `develop` CI(verify·통합 테스트·빌드)가 끝날 때까지 기다려 결과를 보고한다. PR은 최신 `develop`을 반영해야 머지된다(strict status checks).

브랜치: `develop`(기본, 개발 통합) ← 기능 브랜치(`feat/…`, `fix/…`, `chore/…`)를 squash 머지. 배포는 `develop` → `main` 릴리스 PR을 merge commit으로 머지한다. `main`은 프로덕션이다(D43).

사용자 확인은 **계획 승인**과 **머지** 두 번만 받는다(D73). 나머지는 멈추지 않고 진행한다.

1. `/issue <설명>` — 이슈가 없는 새 작업·버그는 먼저 이슈로 만든다. 결정할 점이 있을 때만 묻고 바로 만든다. 구현은 하지 않는다.
2. `/task <이슈 번호>` — 브랜치를 만들고 계획을 보여준다. 키·선행 작업 등 물을 것은 계획에 모아 한 번에 묻는다. **승인 전에는 구현하지 않는다.**
3. 구현 — 로직(service·집계·날짜·소유권·409)은 테스트를 먼저 쓴다. 커밋·PR 제목은 Conventional Commits 타입(`feat:` 등)만 영어, 요약·본문은 한국어(예. `feat: 복습 화면 추가`)(D55).
4. `/ui-check` — UI가 바뀌었으면 구현에 이어 자동으로 확인한다(D67).
5. `/task-done` — 이어서 verify·리뷰·`TASKS.md` 갱신 후 확인 없이 PR을 열고 CI 결과까지 보고한다.

중간에 멈추는 경우: 계획에 없던 결정이 필요할 때, 같은 verify 실패를 두 번 고쳐도 안 될 때, 리뷰 차단 지적의 해결 방법을 고르기 어려울 때.

`.claude/settings.json`의 Hook이 수정한 파일에 Prettier를 적용하고, `.env*`·`pnpm-lock.yaml`·`AGENTS.md` 직접 수정을 막는다.
