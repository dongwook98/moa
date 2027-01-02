# moa — Technical Specification

> PRD에서 정의한 MVP를 구현하기 위한 기술 및 데이터 설계 문서. API 계약은 `API.md`, 디자인 토큰과 UI 규칙은 `DESIGN.md`, 결정 근거는 `decisions.md`를 참고한다.

## 1. 기술 스택

| 영역 | 기술 | 사용 목적 |
| --- | --- | --- |
| Framework | Next.js App Router | 라우팅, 서버 렌더링, Route Handlers |
| Language | TypeScript (strict) | 타입 안정성 |
| UI | Tailwind CSS + shadcn/ui | UI 및 디자인 시스템 |
| Block Editor | BlockNote (`@blocknote/shadcn`) | 블록 기반 학습 기록 |
| Server State | TanStack Query | 서버 prefetch 하이드레이션, 클라이언트 캐시, 변경 후 무효화 |
| Form | React Hook Form + Zod | 폼 및 입력 검증 |
| Database | PostgreSQL (프로덕션·프리뷰: Neon, 로컬·CI: Docker) | 영속 데이터 |
| ORM | Prisma | 스키마 및 DB 접근 |
| Authentication | Better Auth (Prisma 어댑터) | 이메일·비밀번호, Google·GitHub OAuth, 세션 |
| Email | Gmail SMTP (nodemailer, 앱 비밀번호) | 비밀번호 재설정, 이메일 인증 메일 |
| Charts | Recharts | 통계 시각화 |
| Theme | next-themes | 라이트·다크·시스템 테마 전환 |
| Testing | Vitest + Playwright | 단위·통합 및 E2E 테스트 |
| CI | GitHub Actions | lint, typecheck, 테스트 |
| Deployment | Vercel (+ Vercel Cron) | 웹 배포, 테스트 계정 일일 초기화 |

### 기술 선택 원칙

- MVP는 Next.js Route Handlers로 API를 구현하고 별도 백엔드 서버는 도입하지 않는다.
- Server Actions는 사용하지 않는다. 변경 작업은 모두 Route Handlers를 통한다.
- 에디터는 직접 구현하지 않고 검증된 라이브러리를 사용한다.
- 에디터 문서 포맷은 어댑터 계층으로 감싸 DB와 강하게 결합하지 않는다.
- 필요성이 확인되지 않은 라이브러리와 추상화를 추가하지 않는다.

## 2. 애플리케이션 구조

권장 디렉터리 구조:

```text
src/
  app/
    (public)/
      page.tsx
      login/
      signup/
      reset-password/
    (app)/
      dashboard/
      journal/
      calendar/
      review/
      analytics/
      settings/           # settings/trash: 휴지통
    api/
      auth/[...all]/      # Better Auth 핸들러
      journals/
      categories/
      tags/
      reviews/
      analytics/
      account/
      trash/
      cron/demo-reset/
      cron/trash-purge/
  components/
    ui/
    layout/
    journal/
    calendar/
    review/
    analytics/
  features/
    auth/
    journal/
    categories/
    tags/
    calendar/
    review/
    analytics/
  lib/
    auth/
    db/
    query/               # QueryClient, query key 팩토리
    validations/
    dates/               # timeZone 인자 기반 날짜 유틸
    utils/
  server/
    http/                # withAuth, 검증, 오류 변환, cron 인증
    services/
    repositories/
    loaders/             # 서버 컴포넌트용 불러오기(없으면 404)
  types/
prisma/
  schema.prisma
  seed/                  # 테스트 계정 시드
tests/
docker-compose.yml
```

기능별 코드는 가능한 한 `features` 아래에 응집한다. 모든 컴포넌트를 전역 공용 컴포넌트로 만들지 않는다. 서버 전용 코드는 `features`에 두지 않고 `server` 아래에 둔다. 파일별 역할은 `CONVENTIONS.md` §1.1·§2.1.

## 3. 데이터 모델

### 3.1 관계 개요

```mermaid
erDiagram
    USERS ||--o{ JOURNALS : owns
    USERS ||--o{ CATEGORIES : creates
    USERS ||--o{ TAGS : creates
    JOURNALS ||--o{ JOURNAL_TAGS : has
    TAGS ||--o{ JOURNAL_TAGS : assigned
    CATEGORIES |o--o{ JOURNALS : classifies
    JOURNALS ||--o| REVIEW_SCHEDULES : schedules
    JOURNALS ||--o{ REVIEW_SESSIONS : reviewed
    USERS ||--o{ REVIEW_SESSIONS : performs
```

### 3.2 주요 테이블

#### users

Better Auth가 Prisma 어댑터로 관리하는 사용자 테이블을 앱 스키마 안에 둔다. 세션·OAuth 계정·인증 토큰·rate limit 테이블(`sessions`, `accounts`, `verifications`, `rate_limits`)도 Better Auth 스키마를 따르며, 컬럼은 snake_case로 매핑한다(`prisma/schema.prisma`). `rate_limits`는 D41.

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| id | TEXT/UUID | PK (Better Auth 생성) |
| email | TEXT | 이메일, UNIQUE |
| email_verified | BOOLEAN | 이메일 인증 여부 (MVP에서는 사용을 막지 않음) |
| name | TEXT | 표시 이름 |
| image | TEXT | 프로필 이미지 URL (OAuth 공급자 제공, nullable) |
| is_demo | BOOLEAN | 테스트 계정 여부, 기본 `false` |
| created_at | TIMESTAMPTZ | 생성 시각 |
| updated_at | TIMESTAMPTZ | 수정 시각 |

사용자별 시간대 컬럼(`timezone`)은 사용자별 시간대 설정(P1) 도입 시 추가한다.

#### journals

| 컬럼 | 타입 | 제약 및 설명 |
| --- | --- | --- |
| id | UUID | PK |
| user_id | FK | 필수, `ON DELETE CASCADE` |
| category_id | UUID | FK, nullable, `ON DELETE SET NULL` |
| title | VARCHAR(200) | NOT NULL, 빈 문자열 허용 (화면에서는 "제목 없음") |
| study_date | DATE | 학습한 날짜, 기본값 오늘(KST) |
| duration_minutes | INTEGER | 0 이상, nullable |
| understanding_level | SMALLINT | 1~5, nullable. **작성 당시 이해도** |
| content | JSONB | 에디터 문서 |
| content_text | TEXT | NOT NULL, 기본 `''`. content에서 뽑은 검색용 일반 텍스트(블록 사이는 줄바꿈, 한 블록 안의 글자 조각은 구분자 없이 이음). 기록을 쓰는 모든 경로(생성·수정·시드)가 `toPlainText(content)`로 함께 저장하고, 기존 기록은 `pnpm db:backfill-content-text`로 채운다. 응답에 싣지 않는다 |
| created_at | TIMESTAMPTZ | 생성 시각 |
| updated_at | TIMESTAMPTZ | 수정 시각, 낙관적 잠금 기준 |
| deleted_at | TIMESTAMPTZ | nullable. 휴지통으로 옮긴 시각. NULL이면 살아 있는 기록 |

기록 삭제는 소프트 삭제(휴지통)다(D75). 기록을 읽거나 고치는 모든 쿼리는 `deleted_at IS NULL` 조건을 넣는다(목록·상세·캘린더·복습·분석·대시보드·태그 교체·낙관적 잠금 수정·첫 기록/첫 복습 판정). 복습 일정·세션처럼 기록을 관계로 거치는 쿼리는 `journal: { deletedAt: null }` 조건을 쓴다.

#### categories

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| id | UUID | PK |
| user_id | FK | 소유 사용자, `ON DELETE CASCADE` |
| name | VARCHAR(50) | 분야명 |
| color | VARCHAR(20) | 분야 색 토큰 키 (`sage`, `peach` 등 8종, `DESIGN.md` §2.5). hex를 저장하지 않는다 |

#### tags

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| id | UUID | PK |
| user_id | FK | 소유 사용자, `ON DELETE CASCADE` |
| name | VARCHAR(50) | 태그명 (처음 입력한 표기 유지) |

#### journal_tags

- `journal_id`와 `tag_id`의 연결 테이블
- 복합 PK `(journal_id, tag_id)`
- 두 FK 모두 `ON DELETE CASCADE`
- 두 리소스가 동일 사용자 소유인지 서비스 계층에서 검증

#### review_schedules

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| id | UUID | PK |
| journal_id | UUID | 대상 기록, **UNIQUE**, `ON DELETE CASCADE` |
| user_id | FK | 소유 사용자, `ON DELETE CASCADE` |
| next_review_date | DATE | 다음 복습일 |

행이 존재하면 복습 활성, 없으면 복습 안 함이다. `status` 컬럼은 두지 않는다. "지연"은 `next_review_date < 오늘(KST)`로 조회 시 계산한다.

#### review_sessions

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| id | UUID | PK |
| journal_id | UUID | 복습 대상, `ON DELETE CASCADE` |
| user_id | FK | 복습 사용자, `ON DELETE CASCADE` |
| reviewed_at | TIMESTAMPTZ | 복습 시각 |
| understanding_level | SMALLINT | 복습 후 이해도, 1~5 또는 NULL |
| memo | TEXT | 선택 복습 메모 |
| next_review_date | DATE | 이 복습에서 지정한 다음 복습일, 복습 종료 시 NULL |

복습 이력은 누적하고 기존 이력을 덮어쓰지 않는다.

### 3.3 데이터 규칙

- 학습 시간은 분 단위 정수로 저장한다. `duration_minutes >= 0`.
- 학습 날짜는 `DATE`, 생성·수정 시각은 UTC `TIMESTAMPTZ`로 구분한다.
- 모든 사용자 소유 데이터에 `user_id`를 둔다.
- `understanding_level`은 1~5 또는 NULL.
- **현재 이해도** = 이해도를 남긴 가장 최근 `review_sessions.understanding_level`, 없으면 `journals.understanding_level`(D46). 조회 시 계산한다.
- **이름 중복:** 분야·태그명은 사용자별로 `lower(trim(name))` 기준 UNIQUE. 저장 시 앞뒤 공백을 제거한다.
- **삭제 정책:**
  - 기록 삭제 → `deleted_at`만 채워 휴지통으로 옮긴다. 연결 데이터(`journal_tags`, `review_schedules`, `review_sessions`)는 그대로 둔다
  - 휴지통 기록의 영구 삭제(개별·비우기·크론) → `journal_tags`, `review_schedules`, `review_sessions` CASCADE 삭제. 영구 삭제는 repository의 `purgeJournals` 한 함수만 거친다(이미지 첨부 시 파일 삭제를 여기에 붙인다)
  - 휴지통 보관은 30일, 기준은 삭제일의 KST 날짜다. 남은 일수 = 30 − (오늘 − 삭제일). 매일 04:00(KST) 크론이 삭제일 + 30일 < 오늘인 기록을 모든 사용자에 걸쳐 영구 삭제한다. 크론은 사용자 컨텍스트가 없어 `userId` 없이 동작하는 유일한 repository 함수다
  - 휴지통 기록은 복원할 수 있고, 복원하면 태그·분야·복습 일정·이력이 그대로 돌아온다
  - 분야 삭제 → 해당 기록의 `category_id`를 NULL("미분류")로 변경
  - 태그 삭제 → `journal_tags`만 CASCADE 삭제
  - 계정 삭제 → 사용자의 모든 데이터(휴지통 기록 포함 기록, 분야, 태그, 복습 일정·이력, 세션, OAuth 연결) 즉시 CASCADE 삭제
- **복습 완료**는 한 트랜잭션에서 `review_sessions` INSERT와 `review_schedules` 갱신(다음 날짜) 또는 삭제(복습 종료)를 수행한다.
- **복습 기본값:** 새 기록은 복습 일정이 기본 활성이다. 기본 프리셋은 이해도 1~2 → 3일 후, 3 또는 미입력 → 3일 후, 4~5 → 2주 후로 시작하며 구현 시 조정할 수 있다. 프리셋은 내일 / 3일 후 / 1주 후 / 2주 후 / 1달 후 + 직접 선택.

### 3.4 인덱스

- `journals(user_id, study_date DESC)`
- `journals(user_id, updated_at DESC)`
- `journals(user_id, category_id, study_date DESC)`
- `journals(user_id, deleted_at)` (휴지통 목록)
- `journals(title gin_trgm_ops)` GIN, `journals(content_text gin_trgm_ops)` GIN (`pg_trgm` 확장, 제목·본문 부분 일치 검색)
- `review_schedules(user_id, next_review_date)`
- `review_schedules(journal_id)` UNIQUE
- `review_sessions(journal_id, reviewed_at DESC)`
- `review_sessions(user_id, reviewed_at DESC)`
- `categories(user_id, lower(trim(name)))` UNIQUE (표현식 인덱스, 마이그레이션 SQL로 작성)
- `tags(user_id, lower(trim(name)))` UNIQUE (표현식 인덱스, 마이그레이션 SQL로 작성)

## 4. 블록 에디터 문서

에디터는 BlockNote를 사용한다. 착수 시 다음을 먼저 스파이크로 검증한다.

- 한글 IME 조합 입력 (데스크톱 Chrome·Safari, iOS Safari, Android Chrome)
- 모바일에서 슬래시 메뉴와 블록 조작 사용성

MVP 블록: Paragraph, Heading 1~3, Bulleted List, Numbered List, Todo(Check List), Quote, Code, Divider

저장 문서는 JSONB로 보관하며 BlockNote 블록 배열을 버전 필드와 함께 감싼다.

```json
{
  "type": "doc",
  "version": 1,
  "blocks": [
    {
      "id": "block-id",
      "type": "heading",
      "props": { "level": 2 },
      "content": [{ "type": "text", "text": "오늘 배운 내용" }]
    },
    {
      "id": "block-id-2",
      "type": "paragraph",
      "content": [{ "type": "text", "text": "클로저의 동작 원리를 학습했다." }]
    }
  ]
}
```

- 어댑터 계층(`features/journal/editor-document`)이 BlockNote 블록 ↔ 저장 문서 변환, 버전 확인, 허용 블록 검증을 담당한다.
- 서버는 저장 전 Zod로 문서 구조와 허용 블록 타입을 검증한다.
- `version`을 두고 추후 문서 마이그레이션이 가능하도록 한다.
- 저장 문서에는 블록별로 쓰는 props(`level` 1~3, `checked`, `start`, `language`)만 남긴다. 글자색·배경색·정렬은 저장하지 않는다(D51). 블록 중첩은 8단계까지.
- 읽기 화면은 같은 스키마로 다시 검증하고, 잘못된 문서는 안내 문구로 대체한다(D54).

## 5. 렌더링 아키텍처

렌더링 방식은 포트폴리오 항목을 채우기 위해 강제로 배치하지 않는다. 사용자 데이터 보호, 초기 로드, 상호작용 요구를 기준으로 선택한다.

| 페이지 | 권장 방식 | 근거 |
| --- | --- | --- |
| 소개 `/`, 약관 `/privacy`·`/terms` | SSG | 정적 콘텐츠와 SEO. 로그인 상태에 따른 버튼만 클라이언트에서 바꾼다(D78) |
| 대시보드 | 서버 prefetch + 하이드레이션 + CSR | 사용자별 초기 데이터와 상호작용 |
| 기록 목록 | 서버 prefetch + 하이드레이션 + CSR | URL 기반 필터·검색·페이지 |
| 기록 작성·수정 | CSR 중심 | 에디터의 복잡한 상호작용 |
| 기록 상세 | 인증 서버 렌더링 | 권한 확인 후 개인 데이터 제공 |
| 캘린더 | 서버 prefetch + 하이드레이션 + CSR | 월 이동과 날짜 선택 |
| 복습 | 서버 prefetch + 하이드레이션 + CSR | 복습 상태 변경 |
| 분석 | 서버 집계 + 클라이언트 차트 | 집계 정확성과 시각화 |

**보안 원칙:** 비공개 학습 기록을 공용 캐시(SSG/ISR)에 넣지 않는다. 인증이 필요한 페이지는 동적 렌더링한다. SSG는 공개 소개 콘텐츠에만 사용한다.

## 6. 데이터 요청 및 캐싱 규칙

- 인증과 소유권 검증은 서버에서 수행한다. repository·service 함수는 `userId`를 필수 인자로 받고 모든 쿼리 조건에 포함한다. DB Row Level Security는 사용하지 않는다.
- **조회:** 조회 로직은 `server/services`에 한 번만 구현한다.
  - 서버 컴포넌트는 `queryClient.prefetchQuery()`에서 service 함수를 **직접** 호출하고 `dehydrate()` 결과를 `<HydrationBoundary>`로 넘긴다. 서버에서 자기 API로 HTTP 요청을 보내지 않는다.
  - 클라이언트의 `useSuspenseQuery()`는 Route Handler(`/api/...`)를 호출하며, Route Handler는 세션 확인 → Zod 검증 → 같은 service 함수를 호출한다.
- **조회 화면 상태:** 로딩은 스켈레톤, 오류는 "불러오지 못했어요" + [다시 시도]를 `<QueryBoundary>`가 맡는다. 조건 UI(필터·탭·기간·월)는 boundary 밖에 두고, 조건이 바뀌면 결과 영역만 스켈레톤으로 바뀐다. 같은 화면의 조건은 history API로 URL만 바꿔 서버 컴포넌트를 다시 그리지 않는다(D84).
- **조회 재시도:** 네트워크 오류와 5xx만 1번 다시 시도하고 4xx는 다시 시도하지 않는다. 429는 `Retry-After`가 있어도 자동으로 다시 시도하지 않는다. `lib/query/get-query-client.ts`에서 한 번 설정한다. 서버 prefetch는 다시 시도하지 않는다.
- **로그인 만료(401):** 조회가 401이면 `queryClient.clear()` 후 `/login?next=<현재 경로>`로 이동한다. 단, 기록 작성·수정 화면은 쓰던 내용을 지키려고 이동하지 않는다. 변경이 401이면 어느 화면이든 이동하지 않고 "로그인이 만료됐어요. 다시 로그인해 주세요."를 보여 준다(D83).
- **변경:** Route Handler + `useMutation()`. 성공 시 관련 query key(목록, 캘린더, 대시보드, 분석, 복습)를 `invalidateQueries()`로 무효화한다.
- **상태 소유권:** 필터·검색·정렬·페이지·캘린더 월·분석 기간은 URL searchParams가 원천이며 query key는 이 값에서 만든다. 서버 데이터는 TanStack Query 캐시가 클라이언트 측 원천이다.
- **캐시 격리:** QueryClient는 브라우저 세션마다 생성하고 로그아웃 시 `queryClient.clear()`를 호출한다.
- **CSRF:** 세션 쿠키 `SameSite=Lax`, 변경 API는 `Content-Type: application/json` 요청만 허용, Better Auth의 origin 검사를 사용한다.

### 6.1 목록 탐색

- 페이지 번호 방식, 페이지당 20개, `?page=` 반영. 필터·검색 변경 시 1페이지로 초기화한다.
- 검색은 `title ILIKE '%q%' OR content_text ILIKE '%q%'`(`%`·`_`·`\` 이스케이프), 입력 300ms 디바운스 후 `?q=` 반영. 검색창은 하나이고 정렬은 `sort` 그대로(관련도 순위 없음). `q`가 있을 때만 `content_text`를 읽어 서버가 일치 부분 앞 20자·뒤 60자를 `snippet`으로 만든다(D76).
- 정렬: `study_date DESC`(기본), `updated_at DESC`.

### 6.2 수동 저장과 충돌 처리

- 저장 중 버튼을 비활성화해 중복 제출을 막는다.
- 저장 실패 시 에디터 내용을 유지하고 상단 배너와 저장 상태 표시에 재시도 버튼을 보여준다(토스트를 쓰지 않음). 재시도는 지금 폼 내용으로 다시 저장한다. 로그인이 만료됐으면(401) 배너에 새 탭으로 여는 [다시 로그인] 링크를 함께 둔다.
- 미저장 변경이 있으면 `beforeunload`와 앱 내 링크 이동에서 확인 다이얼로그를 띄운다. 브라우저 뒤로가기는 막지 않는다(D48).
- 수정 요청은 불러온 시점의 `updated_at`을 함께 보낸다. `UPDATE ... WHERE id = ? AND user_id = ? AND updated_at = ?`가 0행이면 409를 반환하고 "다른 곳에서 수정됨"을 안내한다.

## 7. 날짜·시간대

- MVP는 `APP_TIMEZONE = 'Asia/Seoul'` 고정이다.
- `lib/dates`의 날짜 유틸(오늘, 주·월 경계, 기간 계산, 지연 판정)은 `timeZone`을 인자로 받고, 호출부는 `APP_TIMEZONE`을 넘긴다.
- 서버는 UTC로 동작하므로 "오늘" 계산에 서버 로컬 시간을 직접 사용하지 않는다.

## 8. 분석 정의

- 모든 집계 기준 날짜는 `study_date`다.
- **기간 프리셋:** 이번 주(월~일), 이번 달(1일~말일), 최근 30일(오늘 포함), 직접 선택(최대 366일). 아직 오지 않은 날은 0으로 보인다.
- **학습 시간:** `duration_minutes` 합계. NULL은 제외한다.
- **학습 일수:** 기록이 1개 이상 있는 서로 다른 `study_date` 수. 시간 미입력 기록도 포함한다.
- **기록 수:** 기간 내 `study_date` 기준 기록 개수.
- **분야별:** 학습 시간 비중과 기록 수. 분야 없는 기록은 "미분류"로 집계한다.
- **일별 추이:** 기간 내 모든 날짜를 포함하고 기록 없는 날은 0으로 채운다.
- **지난 기간 대비:** 같은 길이의 직전 기간을 같은 집계 함수로 계산한다(이번 달만 지난 달력월, D52). 이전 값이 0이면 비율 대신 "-"를 표시한다. 이전 기간이 전부 가입 전이면 비교 줄을 숨긴다.

## 9. 인증·계정

- Better Auth: 이메일·비밀번호, Google·GitHub OAuth.
- 비밀번호 재설정·이메일 인증 메일은 moa 전용 Gmail 계정의 SMTP(앱 비밀번호)로 발송한다. 개인 도메인 없이 누구에게나 보낼 수 있다(D82). 발송이 실패해도 가입·재설정 요청 응답은 같고 오류는 로그에만 남는다(수신 주소 없이 SMTP 오류 코드만).
- 이메일 인증 메일은 발송하되 미인증이어도 사용을 막지 않는다.
- 가입·로그인·재설정 요청에 rate limit을 적용한다.
- 이메일이 검증된 OAuth 공급자(Google, GitHub)는 같은 이메일의 기존 계정에 자동 연결한다.
- 계정 삭제는 설정 페이지에서 이메일 입력 확인 후 즉시 수행한다.

### 9.1 테스트 계정

- `users.is_demo = true`인 공용 계정. 로그인 화면의 "테스트 계정으로 체험" 버튼으로 즉시 로그인한다.
- 서버에서 비밀번호 변경, 이메일 변경, 계정 삭제를 차단한다. 공용 계정이라 세션 종료·OAuth 연결도 막는다(D59, 경로는 `API.md` §3).
- 시드: 최근 4~6주치 기록, 분야 3~4개, 태그, 복습 예정·지연·완료가 섞인 데이터.
- 프로덕션은 Vercel Cron이 매일 04:00 KST에 테스트 계정 데이터를 삭제하고 시드를 다시 넣는다. Cron 엔드포인트는 `CRON_SECRET`으로 보호한다. 세션은 남긴다(D61). 시드는 리셋 시점의 오늘 기준 상대 날짜다(`server/services/demo-seed.ts`).
- 테스트 계정 데이터는 제품 지표에서 제외한다.

## 10. 보안 및 개인정보

- 모든 조회·수정·삭제에서 사용자 소유권을 검증한다. 다른 사용자의 리소스 접근은 404로 응답한다.
- 비밀번호는 Better Auth의 해싱을 사용하며 직접 다루지 않는다.
- 에디터 본문 렌더링 시 XSS를 방지한다. 저장·조회 시 허용 블록을 검증하고, 읽기 화면은 HTML 문자열 없이 검증한 블록을 React 요소로 그린다. 링크는 http(s)·mailto만 허용한다(D50).
- 비공개 페이지는 검색엔진 색인을 차단한다.
- 로그에 학습 일기 본문 등 개인 데이터를 남기지 않는다. 오류 로깅은 MVP에서 Vercel 로그를 사용한다. 앱이 직접 남기는 오류 로그(`server/http/handler`, 크론, 테스트 계정 로그인)는 오류 이름·상태 코드만 쓰고, Prisma는 `errorFormat: "minimal"`로 쿼리 인자를 오류 메시지에 펼치지 않는다.
- 파일 업로드는 MVP 이후 추가하며, 타입·크기·권한 검증을 포함한다.

## 11. 환경

| 환경 | DB | OAuth | 테스트 계정 |
| --- | --- | --- | --- |
| 로컬 | Docker Postgres (Windows는 Docker Desktop + WSL2, 줄바꿈은 `.gitattributes` LF 고정) | 선택(로컬 콜백 등록 시) | 시드 스크립트 |
| CI | GitHub Actions `services: postgres` | 사용 안 함 | 테스트 픽스처 |
| 프리뷰(`develop`) | Neon 브랜치 `preview/develop`(Vercel 통합) | 버튼 숨김 | 시드, 리셋 Cron 없음 |
| 프로덕션 | Neon | Google·GitHub | 시드 + 매일 리셋 Cron |

### 11.1 배포 (D81)

`main` 머지가 프로덕션, `develop` 머지가 프리뷰 배포다. 기능 브랜치와 PR은 배포하지 않는다(`vercel.json`의 `git.deploymentEnabled`, D88). 브랜치 이름에 `/`가 있어 전체를 끄는 패턴은 `*`가 아니라 `**`로 쓴다. Vercel 빌드 명령은 `pnpm vercel-build`(`vercel.json`)이고 환경마다 아래를 차례로 돈다(`src/lib/deploy/build-steps.ts`).

| 환경 | 빌드 단계 |
| --- | --- |
| 프로덕션 | `prisma migrate deploy` → `next build` |
| 프리뷰 | `prisma migrate deploy` → `prisma db seed`(테스트 계정) → `next build` |
| 그 밖(로컬·CI) | `next build` |

마이그레이션은 Neon 통합이 넣는 `DATABASE_URL_UNPOOLED`(풀러를 거치지 않는 연결)로, 앱은 `DATABASE_URL`(풀러)로 붙는다. Better Auth 주소는 `BETTER_AUTH_URL`이 있으면 그 값, 없으면 프로덕션은 `VERCEL_PROJECT_PRODUCTION_URL`, 프리뷰는 `VERCEL_BRANCH_URL`(없으면 `VERCEL_URL`)로 정하고 배포별 주소도 trusted origin에 넣는다(`src/lib/auth/urls.ts`).

환경 변수 (Vercel 프로젝트 설정)

| 변수 | 프로덕션 | 프리뷰 | 비고 |
| --- | --- | --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon 통합 | Neon 통합(`preview/develop` 브랜치) | 직접 넣지 않는다 |
| `BETTER_AUTH_SECRET` | ✓ | ✓ | 환경마다 다른 값 (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | 개인 도메인을 붙일 때만 | 넣지 않음 | 없으면 Vercel 주소 |
| `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | ✓ | ✓ | Gmail 주소·앱 비밀번호. `EMAIL_FROM`(예. `moa <주소>`)이 없으면 `SMTP_USER`. production 모드에서 키가 없으면 메일이 발송되지 않는다 |
| `CRON_SECRET` | ✓ | – | Cron은 프로덕션에서만 돈다 |
| `NEXT_PUBLIC_OAUTH_ENABLED` | OAuth 키를 넣으면 `true` | `false` | D25 |
| `GOOGLE_*`, `GITHUB_*` | OAuth를 켤 때 | – | 콜백: `https://<프로덕션 주소>/api/auth/callback/google`·`/github` |

Gmail은 발신자를 인증한 계정 주소로 바꾸므로 `EMAIL_FROM`의 주소는 `SMTP_USER`와 같아야 한다. 발송 한도는 하루 약 500통이다. 앱 비밀번호는 Google 계정 2단계 인증을 켠 뒤 만든다. 본문 검색 백필(`pnpm db:backfill-content-text`)은 `content_text` 도입 전 기록이 있는 DB에만 필요하므로 새 프로덕션 DB에는 돌리지 않는다.

## 12. 테스트 전략

**Unit**

- 날짜 범위 계산 (KST 경계, 월 경계, 윤년, 월요일 시작 주)
- 학습 시간 집계
- 복습 기본 프리셋 계산 (이해도 → 기본 간격)
- 지난 기간 범위 계산 및 비교 값(0 나누기 포함)
- 휴지통 남은 일수·정리 기준 시각(KST 자정 전후, 월 경계)
- 입력 스키마 검증
- 에디터 문서 직렬화/역직렬화 및 허용 블록 검증

**Integration** (Docker Postgres, Prisma mock 사용 안 함)

로컬은 워크트리마다 다른 DB(`moa_test_<경로 해시 8자>`)를 쓰고, 없으면 실행할 때 만든다. `TEST_DATABASE_URL`을 지정하면(CI) 그 DB를 쓴다. 없어진 워크트리의 DB는 `pnpm db:test:prune`으로 지운다(D87).

- 기록 CRUD와 소유권
- 낙관적 잠금 충돌(409)
- 복습 완료 시 일정 및 이력 갱신 트랜잭션, 복습 종료 시 일정 삭제
- 기록·분야·태그·계정 삭제 시 연관 데이터 처리
- 휴지통: 이동 후 목록·상세·캘린더·복습·분석·대시보드에서 제외, 복원 시 연관 데이터 유지, 휴지통 기록의 수정·복습 변경 404, 영구 삭제 CASCADE, 비우기는 내 것만, 크론은 기한(KST 날짜) 지난 기록만, 계정 삭제·테스트 계정 초기화 시 휴지통 기록 삭제
- 분야·태그 대소문자·공백 중복 방지
- 테스트 계정 보호 동작
- 통계 집계 결과 검증

**E2E** (Playwright, 이메일·비밀번호 계정 사용)

1. 가입 및 로그인
2. 기록 작성 및 저장
3. 수정 후 새로고침해도 데이터 유지
4. 다른 사용자 데이터 접근 차단 (계정 2개로 URL·API 접근 시 404)
5. 캘린더 날짜 선택 및 상세 진입
6. 복습 완료 처리
7. 통계와 원본 데이터 일치
8. 테스트 계정 로그인 및 시드 데이터 표시

**수동 체크리스트**

- Google·GitHub OAuth 로그인 및 계정 자동 연결 (프로덕션)
- 비밀번호 재설정 메일 수신 및 재설정
- 한글 IME 입력 (모바일 포함)
