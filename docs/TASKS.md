# moa — Development Tasks

> MVP를 작은 단위로 구현하기 위한 실행 계획
> 작업은 완료 기준을 통과한 뒤 다음 단계로 진행한다.

## 개발 원칙

- 저장소와 기존 코드 구조를 먼저 확인한다.
- 한 작업 단위에서 하나의 사용자 가치 또는 기술 기반을 완성한다.
- 작업 전에 영향 범위와 완료 조건을 확인한다.
- 요청하지 않은 기능과 불필요한 라이브러리를 추가하지 않는다.
- TypeScript strict를 유지하고 `any`를 피한다.
- lint, typecheck, 관련 테스트를 통과시키기 전 완료로 처리하지 않는다.
- 큰 구조 변경보다 현재 아키텍처를 존중하는 최소 변경을 우선한다.
- 설계 결정을 바꾸면 `decisions.md`에 근거를 기록한다.

## Phase 0 — 프로젝트 기반

### TASK-001 프로젝트 초기 설정

- [x] Next.js App Router 프로젝트 생성
- [x] TypeScript strict 설정
- [x] Tailwind CSS 및 shadcn/ui 설정
- [x] ESLint 및 포맷 규칙 설정
- [x] 환경 변수 예시 파일 작성
- [x] Pretendard 폰트, 타이포 스케일 설정
- [x] 디자인 토큰 CSS 변수 (라이트·다크, 상태 색, 분야 색) 및 shadcn/ui 테마 적용 (`DESIGN.md`)
- [x] `next-themes` 테마 전환 (시스템 기본)
- [x] `<Mascot>` 컴포넌트 (없는 표정은 `default`로 대체 — 8종이 갖춰져 D65에서 제거)
- [x] 기본 레이아웃
- [x] TanStack Query Provider 및 서버 prefetch·하이드레이션 헬퍼
- [x] `lib/dates` 기반: `APP_TIMEZONE`, `timeZone` 인자 기반 "오늘" 유틸
- [x] GitHub Actions CI (lint, typecheck)

완료 기준:

- 개발 서버 실행
- lint 및 typecheck 통과 (로컬·CI)
- 기본 페이지 렌더링

### TASK-002 데이터베이스 및 인증 기반

- [x] `docker-compose.yml`로 로컬 Postgres 구성
- [x] Prisma 설정 및 첫 마이그레이션
- [x] Better Auth 설정 (Prisma 어댑터, `is_demo` 필드)
- [ ] 이메일·비밀번호 가입/로그인, Google·GitHub OAuth — 이메일·비밀번호 가입/로그인 완료. OAuth는 키 등록 후 수동 확인
- [ ] 같은 이메일 OAuth 계정 자동 연결 — 키 등록 후 수동 확인
- [ ] 메일 연동: 비밀번호 재설정 메일, 이메일 인증 메일(soft) — 키 없을 때 개발 콘솔·테스트 보관함으로 확인. 발송은 TASK-030에서 Gmail SMTP로 교체, 실발송은 키 등록 후 확인
- [x] 가입·로그인·재설정 rate limit
- [x] 로그인·회원가입·비밀번호 재설정 화면
- [x] 보호 라우트 및 세션 처리
- [x] 사용자 소유권 검증 패턴 확립 (repository·service의 `userId` 필수 인자)
- [x] Route Handler 공통 처리: 세션 확인, Zod 검증, JSON Content-Type 검사, 오류 응답 형식
- [x] 로그아웃 시 `queryClient.clear()`

완료 기준:

- 가입·로그인·로그아웃·비밀번호 재설정 가능
- 비로그인 사용자는 보호 페이지·API 접근 불가
- 서버에서 현재 사용자 확인 가능

## Phase 1 — 학습 기록

### TASK-003 Journal 데이터 모델 및 CRUD

- [x] Journal 스키마 작성 (`deleted_at` 없음 → TASK-027에서 추가, title 빈 문자열 허용)
- [x] 생성·조회·수정·삭제 service 및 Route Handlers
- [x] Zod 입력 검증
- [x] 소유권 검사 (타인 리소스 404)
- [x] 하드 삭제 및 확인 다이얼로그 (TASK-027에서 휴지통으로 바뀜)
- [x] 목록 및 상세 화면 (서버 prefetch + 하이드레이션)
- [x] 통합 테스트 환경 (Docker Postgres, 테스트 전 마이그레이션 리셋, CI `services: postgres`)

완료 기준:

- 본인 기록 CRUD 가능
- 다른 사용자 기록 접근 불가
- 잘못된 입력 거부

### TASK-004 블록 에디터

- [x] **스파이크:** BlockNote 한글 IME(데스크톱·모바일), 모바일 슬래시 메뉴·블록 조작 검증
- [x] BlockNote(`@blocknote/shadcn`) 적용
- [x] MVP 블록 타입 설정
- [x] 문서 어댑터: 블록 ↔ 저장 문서 변환, 버전 필드, 허용 블록 검증
- [x] 에디터 문서 저장/불러오기
- [x] 읽기 전용 렌더링 (XSS 방지)

완료 기준:

- 지원 블록 생성·수정·삭제 가능
- 저장 후 다시 열어도 문서 구조 유지
- 빈 문서 및 잘못된 문서 처리
- 스파이크 결과를 `decisions.md`에 기록

### TASK-005 수동 저장 및 변경 보호

- [x] 저장 상태 UI (저장 중·완료·실패)
- [x] 저장 중 버튼 비활성화로 중복 제출 방지
- [x] 저장 실패 시 내용 유지 및 재시도
- [x] 미저장 변경 이탈 경고 (`beforeunload`, 앱 내 이동)
- [x] `updated_at` 기반 낙관적 잠금 및 409 충돌 안내

완료 기준:

- 저장 실패 상태를 사용자가 인지 가능하며 입력 내용이 사라지지 않음
- 새로고침 후 마지막 저장 내용 유지
- 동시 수정 시 나중 저장이 앞선 저장을 조용히 덮어쓰지 않음

## Phase 2 — 학습 데이터 정리

### TASK-006 분야 및 태그

- [x] Category CRUD (설정 페이지의 분야 관리)
- [x] 분야 색 8종 프리셋 선택 (토큰 키 저장, 미사용 색 기본 제안)
- [x] 분야 삭제 시 기록 `category_id` SET NULL
- [x] Tag 생성 및 연결, 태그 입력 자동완성
- [x] 사용자별 `lower(trim(name))` UNIQUE 표현식 인덱스
- [x] 기록 작성/수정 폼에 연결 (분야 선택 입력)

완료 기준:

- 사용자가 분야와 태그를 관리할 수 있음
- 대소문자·공백만 다른 중복 이름 생성 불가
- 다른 사용자의 분야/태그 연결 불가

### TASK-007 기록 목록 및 탐색

- [x] 최신순 목록
- [x] 날짜 필터
- [x] 분야 필터 (미분류 포함)
- [x] 태그 필터 (자동완성으로 고르는 단일 선택)
- [x] 제목 검색 (`ILIKE`, 300ms 디바운스)
- [x] 정렬 (`study_date`, `updated_at`)
- [x] 페이지 번호 페이지네이션 (20개, 필터 변경 시 1페이지)

완료 기준:

- 조건을 조합해 기록을 찾을 수 있음
- 필터·검색·정렬·페이지가 URL searchParams와 일관됨

## Phase 3 — 복습과 캘린더

### TASK-008 월간 캘린더

- [x] 월간 날짜 그리드
- [x] 날짜별 기록 존재 표시
- [x] 날짜별 학습 시간 요약
- [x] 이전/다음 달 이동 (URL 반영)
- [x] 날짜 선택 시 기록 목록 표시

완료 기준:

- 월 경계와 윤년 처리 정상 (KST 기준)
- 날짜와 기록 데이터 일치

### TASK-009 복습 기능

- [x] ReviewSchedule 모델 (`journal_id` UNIQUE, `status` 없음) — TASK-003 마이그레이션에 포함(D47)
- [x] ReviewSession 모델 — TASK-003 마이그레이션에 포함(D47)
- [x] 기록 저장 폼의 복습 설정: 기본 활성, 이해도별 기본 프리셋, 프리셋·직접 선택, "안 함" — TASK-003에서 구현
- [x] 예정/지연(조회 시 계산)/완료 목록
- [x] 복습 완료 및 이해도·메모 기록
- [x] 다음 복습일 설정 또는 복습 종료 (한 트랜잭션)
- [x] 기록 상세의 이해도 변화 표시 (작성 당시 → 현재) — 카드는 TASK-003에서 구현, 이번에 상세 복습 카드에 [지금 복습하기]·[일정 변경]·[복습 예약하기] 추가

완료 기준:

- 복습 예정 기록이 날짜 기준으로 조회됨
- 완료 시 이력이 누적됨
- 다음 일정이 정확히 갱신되거나 종료됨

## Phase 4 — 분석 및 대시보드

### TASK-010 통계 집계

- [x] 기간 프리셋 (이번 주·이번 달·최근 30일·직접 선택)
- [x] 기간별 총 학습 시간
- [x] 학습 일수 및 기록 수
- [x] 일별 학습 시간 시계열 (빈 날 0)
- [x] 분야별 집계 (미분류 포함)
- [x] 지난 기간 대비 (0 나누기, 가입 전 기간 처리)

완료 기준:

- 테스트 데이터의 기대 집계값과 일치
- 시간 미입력 기록은 시간 합계에서 제외, 학습 일수·기록 수에는 포함
- 미분류 데이터 처리 기준 일관

### TASK-011 대시보드

- [x] 오늘 현황
- [x] 주간 학습 요약
- [x] 최근 기록
- [x] 복습 예정·지연 요약
- [x] 빠른 기록 진입
- [x] 신규 사용자 빈 상태
- [x] 이메일 미인증 사용자에게 닫을 수 있는 인증 안내 한 줄 (SCREENS §2 가입)

완료 기준:

- 신규 사용자와 기존 사용자 상태 모두 정상
- 각 위젯의 오류가 전체 페이지를 불필요하게 중단시키지 않음

## Phase 5 — 계정과 테스트 계정

### TASK-012 설정 및 계정

- [x] 표시 이름 변경
- [x] 비밀번호 변경 (이메일 가입자) — 테스트 계정은 UI 비활성화 + 서버 차단(TASK-013 훅)
- [x] 연결된 OAuth 계정 표시
- [x] 테마 선택 (라이트·다크·시스템)
- [x] 로그아웃
- [x] 계정 삭제 (이메일 입력 확인, 전체 CASCADE 즉시 삭제) — 테스트 계정 403 포함

완료 기준:

- 계정 삭제 후 해당 사용자 데이터가 DB에 남지 않음

### TASK-013 테스트 계정

- [x] `is_demo` 계정 및 시드 스크립트 (4~6주 기록, 분야 3~4개, 태그, 복습 예정·지연·완료) — `pnpm db:seed`, 첫 체험 요청에서도 자동 시드(D60)
- [x] 로그인 화면 "테스트 계정으로 체험" 버튼 — 상단 고정 배너(D38) 포함
- [x] 비밀번호·이메일 변경, 계정 삭제 서버 차단 — 세션 종료·OAuth 연결도 차단(D59). `DELETE /api/me`의 403은 TASK-012에서 `assertNotDemo`로 연결
- [x] 일일 리셋 Route Handler + Vercel Cron (`CRON_SECRET`, 프로덕션 전용) — 매일 04:00 KST, 세션 유지(D61)

완료 기준:

- 버튼 한 번으로 데이터가 채워진 대시보드·캘린더·분석·복습 확인 가능
- 테스트 계정의 계정 변경·삭제 요청이 거부됨
- 리셋 후 시드 상태로 복구됨

## Phase 6 — 품질 및 출시

### TASK-014 반응형 및 접근성

- [x] 데스크톱 사이드바 (새 기록 버튼, 테마 전환)
- [x] 태블릿 접힌 사이드바
- [x] 모바일 하단 탭 바 (홈 / 기록 / + / 복습 / 분석), 기록 탭의 목록·캘린더 전환 — 전환 UI는 TASK-008
- [x] 라이트·다크 모드 전 화면 대비 확인 — 토큰 대비 테스트 `src/app/design-tokens.test.ts`, 텍스트 링크용 `link` 토큰(D63)
- [x] `prefers-reduced-motion` 대응 — `globals.css` 전역 미디어 쿼리(TASK-001), Recharts 3 `isAnimationActive: 'auto'`
- [x] 에디터 모바일 사용성 — 탭 바 숨김(D64)·상단 [저장] 고정·`interactiveWidget: resizes-content` 완료. "세부 정보" 요약 줄 + 하단 시트(SCREENS §5)는 TASK-017(#32)에서 완료
- [x] 키보드 포커스 및 레이블 — 2px 포커스 링, 본문 바로가기, 44px `touch-target`
- [x] 차트 대체 텍스트/요약

### TASK-015 테스트

- [x] 핵심 유틸리티 단위 테스트 — TECH_SPEC §12 항목은 각 작업에서 작성, 이번에 점검
- [x] 기록 CRUD·낙관적 잠금 통합 테스트 — 사용자·태그 삭제 연관 데이터, 태그 중복 DB 제약 보강
- [x] 사용자 격리 테스트 — 통합(API별 404) + E2E(계정 2개로 화면 URL·API 404)
- [x] 복습 흐름 테스트 — 통합 + E2E(복습 완료 → 이력·이해도 변화)
- [x] 핵심 E2E 시나리오 (CI 포함) — §12 1~8 `tests/e2e/`, CI `e2e` 작업(D80)
- [ ] 수동 체크리스트 (OAuth, 재설정 메일, 한글 IME) — `docs/MANUAL_CHECKLIST.md` 작성. OAuth는 TASK-016 배포 후, 재설정 메일은 Gmail 키 준비 후 직접 확인

### TASK-016 배포 및 운영

이슈 #16. 결정 D81. 대시보드 작업(Vercel·Neon·Gmail 앱 비밀번호·OAuth)은 TECH_SPEC §11.1 순서로 한다.

- [x] 빌드에서 마이그레이션, 프리뷰 테스트 계정 시드, Better Auth 주소를 Vercel 변수로 (`pnpm vercel-build`)
- [ ] Vercel 프로젝트 및 Neon 연동
- [ ] `develop` 프리뷰의 Neon 브랜치 + 테스트 계정 시드, 프리뷰 OAuth 버튼 숨김 (PR별 프리뷰는 TASK-031에서 끔)
- [ ] 환경 변수 설정
- [ ] 개인 도메인 연결 — 도메인 없음, 첫 배포는 `*.vercel.app`. 메일은 도메인 없이 Gmail SMTP(D82)
- [ ] OAuth 앱 프로덕션 콜백 등록
- [x] 오류 로깅 (Vercel 로그, 개인 데이터 미기록 확인 — 앱 로그는 오류 이름만, Prisma `errorFormat: "minimal"`)
- [x] 개인정보 및 계정 삭제 안내 (`/privacy`에 휴지통 30일 보관 추가)
- [x] 마스코트 에셋 8종 준비 (`DESIGN.md` §6.4 규격)
- [ ] 실제 사용자 5~10명 테스트

### TASK-017 모바일 에디터 세부 정보 하단 시트

TASK-014에서 분리(#32). TASK-006 머지 뒤 진행.

- [x] 모바일에서 메타 필드를 "세부 정보" 요약 줄(날짜 · 분야 · 시간 · 이해도)로 접기
- [x] 요약 줄을 탭하면 하단 시트에서 편집
- [x] 시트가 닫혀 있을 때 메타 필드 검증 오류 처리

완료 기준:

- 390px 화면에서 제목 → 세부 정보 요약 줄 → 에디터가 첫 화면 안에 보임

### TASK-018 디자인 하네스: 페이지 폭·타이포·컴포넌트 규칙 강제

#37. 결정 D68·D69·D71.

- [x] 글자 토큰 `text-hero`·`title`·`section`·`card-title`·`body`·`caption`·`micro`·`editor`, 폭 토큰 `narrow`·`default`·`wide`, 라운드 `xs`·`sm`·`lg`·`xl`·`2xl`·`full` (`globals.css`) — `text-card`는 shadcn `--color-card`와 겹쳐 `text-card-title`로 지음
- [x] `<PageContainer width>`·`<PageHeader>`로 `(app)` 페이지 9곳 교체
- [x] 공용 컴포넌트 `<Card>`·`<Notice>`·`<EmptyState>`·`<Skeleton>`으로 카드·안내·빈 상태 4곳·스켈레톤 교체
- [x] 표에 없는 글자 크기·`rounded-md`·`rounded-[…]`·반 단계 간격 정리 (shadcn `ui/` 포함)
- [x] 디자인 규칙 테스트 `src/app/design-rules.test.ts` (예외는 `ALLOW`에 이유와 함께)
- [x] `DESIGN.md` §3·§4·§5·§8, `decisions.md`, `spec-reviewer`·`/ui-check` 체크리스트

완료 기준:

- 디자인 규칙 테스트가 `pnpm verify`에 포함되고 `src`의 금지 패턴 0곳, `text-[14px]`을 넣으면 실패
- 주요 화면의 모습이 전후로 크게 달라지지 않음 (모바일·데스크톱 × 라이트·다크 비교)

### TASK-020 조회 화면을 Suspense 패턴으로 전환

이슈 #43. 결정 D84.

- [x] `<QueryBoundary>`(스켈레톤 + "불러오지 못했어요" + [다시 시도])와 `<ParamLink>` 추가, 화면별 오류 UI 정리
- [x] 도메인별 `xxxQueries`(`queryOptions()`)로 조회 통일, 서버 prefetch도 같은 `queryKey`
- [x] 기록 목록·상세, 캘린더, 복습 목록·시트, 분석, 대시보드, 설정, 휴지통을 `useSuspenseQuery`로 전환
- [x] 캘린더 `?date=` 첫 진입에서 그날 기록도 prefetch
- [x] `TECH_SPEC` §6, `CONVENTIONS` §2.2·§2.3, `SCREENS` §4, `decisions.md`(D84)

완료 기준:

- 화면 조회에 `useQuery`·`keepPreviousData`·`isPending`/`isError` 분기 0곳(보조 조회는 D84 예외)
- 조건을 바꾸면 결과 영역만 스켈레톤이 되고 검색창 포커스·입력값이 유지됨
- 조회가 500이면 해당 영역만 오류가 되고 [다시 시도]로 복구됨. 대시보드는 인사 카드가 남음
- 서버가 채운 첫 화면은 같은 조회를 다시 보내지 않음

### TASK-019 화면 확인을 서브에이전트로

이슈 #39.

- [x] `ui-checker` 에이전트 추가 (개발 서버 → 4가지 조합 스크린샷 → 문서 대조 → 서버 종료)
- [x] `.env` 없는 worktree, 포트 충돌, 늦게 나오는 콘솔 경고 처리
- [x] `/ui-check` 스킬은 경로·상태만 넘기고 결과를 전함
- [x] `CLAUDE.md`·`decisions.md`(D67) 반영

완료 기준:

- 메인 대화에서 스크린샷을 찍거나 열지 않고, 4가지 조합 확인은 유지됨
- 에이전트 지침대로 한 화면을 확인해 스크린샷 4장·콘솔·문서와 다른 점이 보고되고 개발 서버가 정리됨

### TASK-021 /task-done 컨텍스트 줄이기

이슈 #44.

- [x] `/task-done` 0단계: 구현한 세션이면 보존 지침을 붙인 `/compact` 실행 후 재실행을 요청
- [x] `/task-done` 6단계: CI는 백그라운드로 한 번만 기다림, `sleep` 반복 확인 없음
- [x] `CLAUDE.md`·`decisions.md`(D70) 반영

완료 기준:

- `/task-done` 스킬에 compact 요청 조건과 그대로 붙여 쓸 `/compact` 명령이 있음
- CI 대기가 백그라운드 한 번으로 정해져 있고 폴링 루프가 없음

### TASK-027 기록 휴지통

이슈 #57.

- [x] `journals.deleted_at` + `(user_id, deleted_at)` 인덱스, 마이그레이션
- [x] 기록을 읽는 모든 쿼리에 `deletedAt: null` 조건 (목록·상세·캘린더·복습·분석·대시보드·태그 교체·수정·첫 기록/첫 복습 판정)
- [x] 휴지통 이동(`DELETE /api/journals/:id`)·목록·복원·영구 삭제·비우기 API
- [x] 영구 삭제를 `purgeJournals` 한 함수로 모음 (개별·비우기·크론)
- [x] 보관 규칙(KST 날짜 기준 남은 일수·정리 기준) 순수 함수와 단위 테스트
- [x] `GET /api/cron/trash-purge` + `vercel.json` 스케줄, 크론 인증 헬퍼 공통화
- [x] 삭제 다이얼로그 문구·토스트 [되돌리기], 설정 휴지통 섹션, `/settings/trash` 화면
- [x] 통합 테스트 (이동 후 각 화면에서 제외, 복원, 소유권 404, 비우기, 크론 기한, 계정 삭제·데모 초기화)
- [x] `decisions.md`(D75)·`PRD`·`API`·`TECH_SPEC`·`SCREENS` 반영
- [ ] 휴지통 빈 상태 마스코트 (사용자가 에셋 제공 후 추가, `DESIGN.md` §6.1 행 추가)

완료 기준:

- 삭제한 기록이 휴지통에 30일 보관되고 복원·영구 삭제·비우기가 동작함
- 휴지통 기록이 목록·캘린더·복습·분석·대시보드에 나오지 않음
- 30일이 지난 기록은 크론이 영구 삭제하고, 다른 사용자의 기록은 어떤 경로로도 건드리지 않음

### TASK-028 Windows 로컬 개발 환경 정비

이슈 #61.

- [x] `tests/integration/global-setup.ts`: pnpm 대신 node로 prisma CLI 실행(Windows `ENOENT` 해결)
- [x] `src/app/design-rules.test.ts`: 경로 구분자 `/` 정규화
- [x] `.gitattributes`로 줄바꿈 LF 고정
- [x] `.mcp.json`에 Playwright MCP(`@playwright/mcp@0.0.88`)
- [x] `CLAUDE.md`·`TECH_SPEC` §11에 Windows 준비 절차

완료 기준:

- Windows에서 `pnpm verify`·`pnpm test:integration` 통과
- Windows에서 Playwright로 화면 스크린샷을 찍을 수 있음
- Linux CI 계속 통과

### TASK-029 기록 본문 검색

이슈 #63.

- [x] `pg_trgm` 확장, `journals.content_text` 컬럼, `title`·`content_text` GIN trigram 인덱스 마이그레이션
- [x] 에디터 문서 → 일반 텍스트 `toPlainText`, 스니펫 `makeSnippet`·강조 `splitByQuery` 순수 함수와 단위 테스트
- [x] 생성·수정·테스트 계정 시드가 `content_text`를 함께 저장
- [x] 백필 `pnpm db:backfill-content-text`(멱등, 수정 시각 유지)
- [x] `GET /api/journals`의 `q`를 제목 또는 본문 부분 일치로, 목록 항목에 `snippet`
- [x] 검색창 "제목·본문 검색", 카드 스니펫 최대 2줄과 검색어 강조(`selected` 토큰)
- [x] 통합 테스트 (본문 2글자 검색, 수정 반영, 휴지통·타인 제외, `%`·`_`, 스니펫, 시드, 백필)
- [x] `decisions.md`(D76)·`PRD`·`API`·`TECH_SPEC`·`SCREENS`·`DESIGN`·`CLAUDE.md` 반영
- [ ] 프로덕션 배포 때 마이그레이션 뒤 백필 1회 실행 (TASK-016)

완료 기준:

- 본문에만 있는 한글 단어(2글자 포함)로 기록이 검색되고 제목 검색·필터·정렬·페이지가 그대로 동작함
- 휴지통·타인 기록은 검색되지 않음
- 본문에서 찾은 기록은 목록 카드에 일치 부분 미리보기와 검색어 강조가 보임

### TASK-022 코드 관례 문서와 기존 코드 정리

이슈 #47. 결정 D77.

- [x] `docs/CONVENTIONS.md` 추가, `CLAUDE.md` 문서 목록·`spec-reviewer` 체크리스트에서 참조
- [x] 변경 실패를 `onError` + 상태로 (`journal-detail`·`account-dialogs`·`demo-sign-in-button`), 데모 시작 요청을 `features/demo/queries.ts`로
- [x] 파라미터 파싱을 `params.ts`로 (`review`·`analytics`·`calendar`), 변경 함수·service 이름을 동작 이름으로
- [x] DTO 타입을 `*-view.ts`로, `DbClient`를 `lib/db`에서 한 번만 정의, `isUniqueViolation` 추가
- [x] 서버 전용 코드를 `src/server/`로: loader는 `server/loaders`, `assertUuidOr404`·cron 인증은 `server/http`
- [x] `process.env`를 인프라 모듈로 (`CRON_SECRET`, `NEXT_PUBLIC_OAUTH_ENABLED`)
- [x] 통합 테스트 `ErrorBody`·`insertJournal`을 `helpers.ts`·`factories.ts`로

완료 기준:

- 이슈의 `rg` 정리 대상 0곳
- 기존 unit·integration 테스트가 전후로 통과

### TASK-023 조회 재시도와 로그인 만료(401) 처리

이슈 #48. 결정 D83.

- [x] 조회 재시도는 네트워크 오류·5xx만 1번, 4xx는 0번 (`lib/query/retry.ts`)
- [x] 조회 401이면 캐시를 비우고 `/login?next=<현재 경로>`로 이동, 기록 작성·수정 화면은 제외
- [x] 변경 401이면 이동하지 않고 안내, 기록 폼은 [다시 로그인](새 탭) + [다시 시도]
- [x] `TECH_SPEC.md` §6·`SCREENS.md` §0·`CONVENTIONS.md` §2.2 갱신

완료 기준:

- 재시도·이동 판단 unit 테스트 통과
- 세션 쿠키를 지운 뒤 목록을 다시 조회하면 로그인 화면으로 가고, 기록 수정 화면에서 저장하면 안내가 뜨며 입력 내용이 남음 (E2E)

### TASK-024 JournalForm 분리와 복습 날짜 선택 UI 통합

이슈 #49.

- [x] 폼의 복습 선택을 `ReviewDatePicker`로 교체, `ReviewChoice`를 공용 타입(`"end"`)으로 통일
- [x] 저장·충돌·재시도·이탈 경고를 `use-journal-form.ts` 훅으로
- [x] 학습 시간·태그의 입력 중 상태를 `duration-field.tsx`·`tag-field.tsx`로 내림
- [x] 상단 바·이해도는 같은 파일의 작은 컴포넌트로, `ChoiceChip`·`FieldError`는 공용으로
- [x] 폼 동작 E2E 추가 (복습일 직접 선택, 학습 시간, 입력 중 태그, 태그 10개 제한, 저장 실패·재시도, 409, 이탈 확인)

완료 기준:

- `JournalForm` 본문의 `useState` 20개 → 11개, 저장 로직은 훅
- 복습 날짜 선택 UI 구현이 `ReviewDatePicker` 하나
- 기록 작성·수정 화면이 전후로 같음 (모바일·데스크톱 × 라이트·다크 스크린샷 비교)

### TASK-025 워크트리별 통합 테스트 DB

이슈 #51. 결정 D87.

- [x] `TEST_DATABASE_URL`이 없으면 DB 이름을 워크트리 경로로 정함(`moa_test_<해시 8자>`)
- [x] 글로벌 셋업이 DB가 없으면 만들고 마이그레이션
- [x] 없어진 워크트리의 DB를 지우는 `pnpm db:test:prune`
- [x] `CLAUDE.md`·`TECH_SPEC` §12·`decisions.md`(D87)

완료 기준:

- 워크트리 2개에서 `pnpm test:integration`을 동시에 실행해도 둘 다 통과
- `TEST_DATABASE_URL`을 지정하면 그 DB를 사용(CI 설정 변경 없음)
- 새 워크트리의 첫 실행에서 DB 생성·마이그레이션

### TASK-026 소개(랜딩) 화면

이슈 #46. 결정 D78·D79.

- [x] 히어로: 모아 1개(`preload`) + 슬로건 + [시작하기](`/signup`) [테스트 계정으로 체험](`DemoSignInButton next="/dashboard"`)
- [x] 헤더(로고 + [로그인])와 푸터(`/privacy`·`/terms` 링크)를 `(site)` 레이아웃으로
- [x] Record / Review / Growth 블록: 테스트 계정 시드 상태 캡처 3화면 × 라이트·다크 WebP 6장(`public/landing/`), 현재 테마 이미지만 표시
- [x] 하단 CTA 반복
- [x] `/privacy`, `/terms` 최소 정적 페이지
- [x] SSG 유지, 로그인 상태면 CTA를 [대시보드로]로, 헤더 [로그인]은 숨김 (클라이언트 세션 확인)
- [x] PRD §4 라우트 표, SCREENS §1, TECH_SPEC §5, `decisions.md`(D78·D79)

완료 기준:

- `/`·`/privacy`·`/terms`가 빌드 결과에서 정적(○)
- 비로그인: [시작하기] → `/signup`, [테스트 계정으로 체험] → 한 번 눌러 `/dashboard` / 로그인 상태: [대시보드로]
- 모바일·데스크톱 × 라이트·다크에서 각 테마 캡처가 보이고 콘솔 경고 0건, 터치 영역 44×44px 이상

## MVP 완료 게이트

- [ ] 가입부터 기록 작성까지 핵심 흐름 동작
- [ ] 테스트 계정으로 핵심 흐름 체험 가능
- [ ] 기록 CRUD와 수동 저장·충돌 처리 안정화
- [ ] 캘린더에서 기록 확인 가능
- [ ] 복습 일정 및 이력 동작
- [ ] 분석 수치 검증 완료
- [ ] 사용자 간 데이터 격리 검증
- [ ] 모바일 핵심 흐름 확인
- [ ] lint, typecheck, 테스트 통과
- [ ] 프로덕션 배포 확인

### TASK-030 메일 발송을 Gmail SMTP로 교체

이슈 #69. 결정 D82.

- [x] `src/lib/email`의 발송을 Resend에서 nodemailer + Gmail SMTP로 (`resend` 의존성 제거)
- [x] 환경 변수 `RESEND_API_KEY` → `SMTP_USER`·`SMTP_PASSWORD`, `EMAIL_FROM`이 비면 `SMTP_USER`
- [x] 키 없을 때 동작 유지(D42) 단위 테스트, SMTP 오류는 코드만 남김
- [x] 메일 발송이 실패해도 가입·재설정 요청이 성공하는 통합 테스트 (Better Auth가 이미 로그로만 처리)
- [x] `decisions.md`(D82)·`TECH_SPEC`·`MANUAL_CHECKLIST` §2·`/privacy`·`.env.example`·`CLAUDE.md`
- [ ] Vercel 환경 변수(Production·Preview)에 `SMTP_USER`·`SMTP_PASSWORD`·`EMAIL_FROM`, `RESEND_API_KEY` 삭제
- [ ] 발신 계정이 아닌 주소로 재설정·인증 메일 수신 확인 (`MANUAL_CHECKLIST` §2)

완료 기준:

- 키를 넣은 로컬(또는 프리뷰)에서 다른 주소로 재설정·인증 메일 수신
- 인증 메일 발송이 실패해도 가입은 성공
- 키 없을 때 dev·test·production 동작이 D42와 같음

### TASK-031 프리뷰 배포를 develop에만 남기기

이슈 #77. 결정 D88.

- [x] `vercel.json`의 `git.deploymentEnabled`로 `main`·`develop`만 배포
- [x] `TECH_SPEC` §11·§11.1, TASK-016 프리뷰 항목, `decisions.md`(D88), `build-steps.ts` 주석
- [ ] 남은 Neon 프리뷰 브랜치 정리 — Neon 콘솔에서 직접, 기본 브랜치와 `preview/develop`은 남김

완료 기준:

- 이 작업의 PR에 Vercel 프리뷰 배포가 생기지 않음
- 머지 후 `develop` 프리뷰 배포 성공

### TASK-034 Claude Code 작업 흐름 정비

이슈 #82. 결정 D90·D91.

- [x] 훅 2개를 Node로 전환(`protect-files.mjs`, `format.mjs`)하고 테스트 추가
- [x] `/task`·`/task-done`: 워크트리·버그 브랜치·`src/features` 화면 변경 처리, diff 기준 `origin/develop`
- [x] `/ui-check`·`ui-checker`: 화면 고르는 기준, `scripts/dev-port.mjs`로 포트 확인·종료
- [x] `spec-reviewer`: 범위 밖 예시에서 전문 검색 제거
- [x] `CLAUDE.md` 정리와 `docs/WINDOWS.md` 분리, `claude-md-improver` 스킬 추가
- [x] `develop`·`main` 필수 체크에 `e2e` 추가

완료 기준:

- Windows 경로로도 보호 파일 수정이 막히고 저장소 안 파일에 Prettier가 적용됨
- `develop`이 다른 워크트리에 있어도 `/task`의 브랜치 명령이 성공
