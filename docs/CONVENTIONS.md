# 코드 관례

코드를 어떻게 나누고 이름 붙이고 테스트하는지 정한다. `CLAUDE.md` "반드시 지킬 것"을 보충하며, 거기 있는 내용은 다시 적지 않는다. 리뷰(`/code-review`, `spec-reviewer`)의 기준으로 쓴다. 규칙을 바꾸면 이 문서를 고치고 `decisions.md`에 새 항목을 추가한다.

"(TASK-NNN에서 적용)"이 붙은 규칙은 정했지만 아직 코드에 반영되지 않았다. 그 작업 전까지 기존 코드는 리뷰에서 지적하지 않고, 새 코드는 규칙을 따른다.

## 1. 백엔드

### 1.1 계층과 책임

| 파일 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `src/app/api/**/route.ts` | `withAuth`로 감싼다 → `parseQuery`·`parseJsonBody`로 검증 → service 호출 → `Response.json` | 비즈니스 규칙, Prisma 호출 |
| `src/server/services/*-service.ts` | 규칙, 트랜잭션, `ApiError` 던지기, DTO 조립 | HTTP 객체(`Request`·`Response`) 다루기 |
| `src/server/services/*-view.ts`, `*-aggregate.ts` | DB 없는 순수 함수(row → DTO, 집계)와 DTO 타입 | DB 접근 |
| `src/server/repositories/*-repository.ts` | Prisma 쿼리만 | `ApiError` 던지기, 규칙 판단 |
| `src/server/loaders/*.ts` | 서버 컴포넌트용. service를 불러 `NOT_FOUND`면 `notFound()` | 규칙 판단 |
| `src/server/http/*.ts` | Route Handler 공통 처리(`withAuth`, 검증, 오류 변환, cron 인증) | 도메인 규칙 |

- 인증이 필요 없는 엔드포인트(`cron`, `auth`, `demo/session`)만 `withAuth` 없이 쓰고, 오류는 `errorResponse(new ApiError(...))`로 같은 형식을 유지한다.
- 상태 코드: 생성 201, 본문 없는 성공 204(`new Response(null, { status: 204 })`).
- service 인자 순서: `(userId, 리소스 id..., input)`.
- service 이름: 단건 `get`, 목록 `list`, 생성 `create`, 수정 `update`, 삭제 `delete`, 있으면 바꾸고 없으면 만들기 `set`, 도메인 동작은 동사(`complete`·`reset`). `remove`는 쓰지 않는다.
- 데이터를 반환하는 export service 함수는 반환 타입을 명시한다. 반환값이 없으면 생략한다.
- 응답 본문은 리소스 그대로. 부가 정보가 있을 때만 `{ journal, isFirstJournal }`처럼 감싼다.
- 트랜잭션은 쓰기가 2개 이상이거나, 읽고 판단한 뒤 쓸 때만 연다.
- 테스트 계정 차단: Better Auth 경로는 `demo-plugin`, 앱 코드는 service에서 `assertNotDemo`.

### 1.2 repository

- `select` 객체를 `satisfies Prisma.XxxSelect`로 정의하고, row 타입은 `Prisma.XxxGetPayload<{ select: typeof ... }>`로 만든다. `include`보다 `select`를 쓴다.
- 함수 이름: `find·count·insert·update·upsert·delete` + 대상(`findJournalDetail`, `countReviewSessions`). 불리언은 `xxxBelongsTo`.
- 단건 수정·삭제는 `updateMany`/`deleteMany`에 `where: { id, userId }`를 넣고 `count`를 반환한다. 0이면 service가 404로 바꾼다.
- 트랜잭션 안에서 부를 수 있는 함수는 마지막 인자로 `client: DbClient = db`를 받는다(`DbClient`는 `lib/db`). service도 같은 타입을 쓴다. 트랜잭션은 service에서 `db.$transaction(async (tx) => ...)`로 연다.
- service에서 repository 함수와 이름이 겹치면 import 별칭을 붙인다(`deleteJournal as deleteJournalRow`).
- Raw SQL은 tagged template(`$queryRaw`·`$executeRaw`)만 쓴다. `*Unsafe`는 쓰지 않는다. LIKE 검색어는 `escapeLike`로 이스케이프한다.

### 1.3 소유권 보충

- URL이 가리키는 리소스가 없거나 남의 것 → 404. 본문이 참조하는 id(`categoryId` 등)가 남의 것 → 422 + `fields`.
- URL 리소스 확인이 본문 값 검증보다 먼저다(D45).
- UUID가 아닌 id는 DB에 묻기 전에 `assertUuidOr404`(`server/http/ids.ts`)로 404 처리한다.

### 1.4 검증·오류·환경

- 스키마는 `src/lib/validations/<도메인>.ts`에 두고, 타입은 `z.infer`(파싱 후)·`z.input`(폼 입력)으로 같은 파일에서 export한다. 클라이언트 폼도 같은 스키마를 쓴다.
- 검증 메시지는 해요체다.
- 서버 시각이 필요한 규칙("오늘 이후")은 스키마가 아니라 service에서 확인한다.
- 오류는 `ApiError(code)`만 던진다. 새 코드는 `server/http/errors.ts`의 `ERROR_STATUS`와 `docs/API.md` §1을 같은 커밋에서 고친다.
- 고유 제약 위반은 DB unique 제약에 맡긴다. 미리 조회해서 막지 않는다(동시 요청). service에서 `isUniqueViolation(error)`(`lib/db/errors.ts`, Prisma `P2002`)로 잡아 `ApiError("DUPLICATE_NAME")`로 바꾼다.
- 본문의 알 수 없는 키는 zod 기본 동작대로 버린다(`.strict()` 쓰지 않음).
- 로그는 `console.error`에 `[api]`·`[cron]` 같은 접두어와 오류 이름·상태 코드만 남긴다. 로거 라이브러리는 쓰지 않는다.
- `process.env`는 그 값을 쓰는 인프라 모듈(`lib/db`, `lib/auth`, `lib/email`, `server/http/cron.ts`)에서만 읽는다. route·service·repository·화면 코드(`src/app`, `src/server/services`, `src/server/repositories`, `src/features`, `src/components`)에서 직접 읽지 않는다. 클라이언트 값(`NEXT_PUBLIC_*`)도 `lib`에서 `process.env.NEXT_PUBLIC_X` 표기 그대로 읽어 export한다.

## 2. 프론트엔드

### 2.1 폴더와 파일

- `src/app/**/page.tsx`는 얇게 유지한다: `metadata`, 레이아웃, `<Suspense>` + `Prefetched*` 서버 컴포넌트. 화면 UI는 `src/features/<도메인>/`에 둔다.
- `src/features/`·`src/components/`에는 서버 전용 코드(service·repository·`next/headers` 사용)를 두지 않는다. 서버 전용은 `src/server/`에 둔다. 서버 DTO 타입의 `import type`은 괜찮다.
- 도메인과 무관한 공용 UI는 `src/components/`, shadcn 원본은 `src/components/ui/`에 둔다.
- 파일 이름은 kebab-case. 역할별 이름:
  - `queries.ts`: query key, 요청 함수, 무효화 함수
  - `params.ts`·`*-params.ts`: URL 파라미터 파싱(테스트 동반)
  - `format.ts`: 표시용 순수 함수(테스트 동반)
  - `use-*.ts`: 훅
  - `*-view.tsx`: 화면 루트 클라이언트 컴포넌트
- named export만 쓴다. default export는 Next.js 파일(`page`·`layout` 등)에만 쓴다.

### 2.2 데이터

- `queries.ts`에는 query key, 요청 함수, 무효화 함수만 둔다. 파라미터 파싱은 `params.ts`에 둔다.
- `xxxKeys = { all, list(...), detail(id) }`. key에 사용자 ID를 넣지 않는다.
- `apiFetch`는 `queries.ts`에서만 부른다. 컴포넌트는 `queries.ts`의 함수를 `queryFn`·`mutationFn`으로 쓴다.
- 함수 이름: 조회는 `fetch*`, 변경은 동작 이름(`createJournal`·`setReviewSchedule`·`updateMyName`·`deleteMyAccount`·`completeReview`). HTTP 메서드 이름(`put*`·`patch*`)은 쓰지 않는다.
- 변경 후 무효화는 `invalidateAfterXxxChange(queryClient)` 하나로 모은다. 목록은 `docs/API.md` §12 표와 같아야 한다.
- 변경 성공 후: 응답으로 받은 단건은 `setQueryData`로 넣고, 나머지는 `void invalidateAfterXxxChange()`로 기다리지 않고 무효화한다. 낙관적 업데이트는 쓰지 않는다.
- `useMutation`은 컴포넌트 안에 둔다. 커스텀 훅으로 감싸지 않는다.
- `apiFetch<T>` 응답은 런타임 검증하지 않는다(같은 레포의 서버 타입을 믿는다).
- 서버 prefetch는 같은 key를 쓰고 `queryFn`에서 service를 직접 부른다. 이미 불러온 단건은 `setQueryData`로 넣는다.
- 서버 DTO 타입은 `@/server/services/*-view.ts`(집계는 `*-aggregate.ts`)에서 `import type`으로만 가져온다. `*-service.ts`는 DTO 타입을 export하지 않는다.
- 조회는 `xxxQueries.list(...)`·`detail(id)`처럼 `queryOptions()`로 key와 `queryFn`을 묶어 `queries.ts`에서 export한다. 컴포넌트는 `useSuspenseQuery(journalQueries.list(params))`로 쓰고, 서버 prefetch는 그 `queryKey`에 service `queryFn`을 쓴다.
- 재시도: 4xx는 다시 시도하지 않는다. 네트워크 오류·5xx만 1번. `get-query-client.ts`에서 한 번 설정한다.
- 401: 조회가 401이면 전역에서 `/login?next=<현재 경로>`로 보낸다(기록 작성·수정 화면은 제외, D83). 변경이 401이면 이동하지 않고 안내를 보여 준다(쓰던 내용 유지). `onError`의 일반 실패 문구는 `mutationErrorMessage(error, "…")`로 감싼다.

### 2.3 화면 상태

- 조회는 `useSuspenseQuery`로 한다. 로딩은 `<Suspense fallback={스켈레톤}>`, 오류는 ErrorBoundary(메시지 + [다시 시도])가 맡고, 둘을 묶은 `<QueryBoundary fallback={스켈레톤}>`을 쓴다. 컴포넌트 안에서 `isPending`·`isError`로 분기하지 않는다.
- 조건이 바뀌는 조회는 `<QueryBoundary key={조건}>`으로 감싼다. Next가 URL 변경을 transition으로 처리해서 key가 없으면 스켈레톤 대신 이전 화면이 남는다.
- 같은 화면의 검색 파라미터만 바꾸는 링크는 `next/link` 대신 `<ParamLink>`를 쓴다(history API). 다른 화면으로 가는 링크는 `next/link`를 쓴다.
- `useQuery`는 보조 조회에만 쓴다: 선택지(분야 선택·태그 자동완성), 조건 UI가 결과를 곁에서 읽는 표시(태그 칩 이름, [휴지통 비우기] 활성 여부). 실패해도 폼·필터는 그대로 쓸 수 있어야 하고, 로딩·오류로 분기하지 않는다. 태그 자동완성만 `keepPreviousData`를 쓴다.
- Suspense·ErrorBoundary는 데이터를 쓰는 영역만 감싼다. 필터·검색창·탭·페이지네이션처럼 조건을 바꾸는 UI는 boundary 밖에 둔다(입력 포커스·상태 유지). 쿼리도 boundary 안쪽 컴포넌트에서 부른다.
- 조건(key)이 바뀌어 스켈레톤이 다시 보이는 것은 허용한다. 이전 결과 유지(transition·`keepPreviousData`)는 쓰지 않는다.
- 한 응답을 여러 카드가 나눠 쓰면 boundary는 하나만 두고, `renderError`에서 카드마다 오류를 그린다(대시보드, SCREENS §0 "위젯 오류").
- 데이터 없음 → 빈 상태(`<EmptyState>`). 로딩은 `<Skeleton>`.
- 변경 실패는 `useMutation`의 `onError`에서 처리한다. `ApiClientError.fields`는 필드 오류 상태에, 그 밖은 폼 오류 상태(또는 토스트)에 넣는다. 렌더에서 `mutation.isError`·`mutation.error`를 읽지 않는다.
- 오류 상태는 다시 제출할 때와 다이얼로그를 닫을 때 비운다.
- 장식용 아이콘에는 `aria-hidden`을 붙인다.

### 2.4 컴포넌트 분리

줄 수가 아니라 경계로 나눈다. 아래 중 하나에 해당하면 나눈다.

1. **데이터 경계**: `useSuspenseQuery`를 부르는 컴포넌트 = 그 데이터를 보여 주는 가장 작은 영역. Suspense·ErrorBoundary 경계와 같다(§2.3).
2. **상태 경계**: 일부 영역에서만 쓰는 상태는 그 영역 컴포넌트로 내린다. 형제끼리 나눠 쓸 때만 위로 올린다.
3. **재사용**: 두 곳 이상에서 쓰면 나눈다. 도메인 UI는 그 도메인 폴더(`features/<도메인>/`)에 두고 다른 도메인이 import해도 된다(예. `calendar` → `journal/journal-card`). 도메인과 무관한 범용 UI만 `components/`에 둔다.
4. **로직과 표시**: 상태·핸들러가 많으면 `use-*.ts` 훅으로 빼고 컴포넌트는 렌더만 한다. 계산은 순수 함수(`format.ts` 등)로 빼서 테스트한다.

파일 단위:

- 화면 하나 = 파일 하나. 그 화면에서만 쓰는 작은 컴포넌트는 export 컴포넌트 아래에 같은 파일로 둔다(`review-list`·`dashboard-view` 방식).
- 다른 파일이 import하거나, 자기 상태·쿼리를 가진 하위 컴포넌트는 자기 파일로 뺀다.
- 하지 않는 것: 한 곳에서만 쓰는 컴포넌트를 `components/`에 두기, `index.ts` 배럴, 크기만 보고 잘라 props를 여러 단계로 내려보내기.

### 2.5 그 밖

- props 타입은 인라인으로 쓴다. 다른 곳에서 재사용하거나 export할 때만 `XxxProps`로 이름 붙인다.

## 3. 테스트

무엇을 어느 층에서 검증할지는 `TECH_SPEC.md` §12를 따른다. 여기서는 쓰는 방식만 정한다.

- **층 나누기:** 판단 로직은 순수 함수로 빼서 unit, 렌더·상호작용은 E2E. 컴포넌트 테스트(jsdom·Testing Library)는 두지 않는다.
- **위치:** unit은 대상 파일 옆 `*.test.ts`, integration은 `tests/integration/<도메인>.test.ts`, E2E는 `tests/e2e/*.spec.ts`.
- **이름:** `describe`는 함수 이름 또는 `"GET /api/journals"`, `it`은 한국어 동작 문장.
- **mock:** 프레임워크 경계(`next/headers`, 세션)만 mock한다. DB·Prisma·service는 mock하지 않는다.
- **integration 호출:** 검증할 Route Handler를 직접 import해 호출하고, `helpers.ts`의 `createTestUser`·`apiRequest`·`routeContext`·`readJson`과 `ErrorBody` 타입을 쓴다.
- **준비 데이터:** 검증 대상이 아닌 데이터는 `db`에 직접 넣는다. 두 파일 이상에서 쓰는 준비 함수는 `tests/integration/factories.ts`에 둔다.
- **필수 케이스:** 모든 엔드포인트에 401. id를 받으면 타인 리소스 404, 본문을 받으면 422.
- **시간:** 날짜에 따라 결과가 바뀌는 테스트는 `vi.useFakeTimers({ toFake: ["Date"] })` + `setSystemTime`으로 KST 자정 근처에 고정한다.
- **버그 수정:** 재현 테스트를 먼저 쓰고 고친다.
- **E2E 선택자:** `getByRole`·`getByLabel` → `getByText` → `locator` 순. `data-testid`는 쓰지 않는다.
- **테스트 DB:** 로컬 통합 테스트는 워크트리마다 다른 DB를 쓴다. (TASK-025에서 적용)
