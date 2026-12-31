# moa — API 명세

> Route Handlers(`src/app/api/**`)의 계약. 조회 로직은 `server/services`에 있고 서버 prefetch와 Route Handler가 같은 함수를 쓴다(`TECH_SPEC.md` §6). 결정 근거는 `decisions.md`.

## 1. 공통 규칙

### 요청·응답

- 모든 응답은 JSON(`application/json; charset=utf-8`). 204는 본문 없음.
- 변경 요청(`POST`, `PUT`, `PATCH`, `DELETE`에 본문이 있는 경우)은 `Content-Type: application/json`만 받는다. 아니면 415.
- 필드 이름은 camelCase.
- ID는 UUID 문자열.
- 학습일·복습일 같은 날짜는 `"YYYY-MM-DD"`(KST 기준 달력 날짜), 시각은 ISO 8601 UTC(`"2026-12-11T03:20:00.000Z"`).
- 학습 시간은 분 단위 정수(`durationMinutes`), 미입력은 `null`.
- 이해도는 `1`~`5` 또는 `null`.

### 인증·권한

- 세션은 Better Auth 쿠키(`SameSite=Lax`). 세션이 없으면 401. 클라이언트는 조회 401이면 로그인 화면으로 이동하고(기록 작성·수정 화면 제외), 변경 401이면 이동하지 않고 안내만 한다(`TECH_SPEC.md` §6).
- 모든 리소스는 현재 사용자 소유만 접근한다. 다른 사용자의 리소스는 존재 여부를 숨기기 위해 **404**로 응답한다.
- 테스트 계정(`isDemo`)이 막힌 동작(계정 정보 변경, 계정 삭제)을 요청하면 403 `DEMO_FORBIDDEN`.

### 오류 형식

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "입력값을 확인해 주세요.",
    "fields": { "title": "200자 이하로 입력해 주세요." }
  }
}
```

| 상태 | code | 상황 |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON 파싱 실패, 알 수 없는 쿼리 값 |
| 401 | `UNAUTHENTICATED` | 세션 없음·만료 |
| 403 | `DEMO_FORBIDDEN` | 테스트 계정 제한 동작 |
| 404 | `NOT_FOUND` | 없음 또는 타인 소유 |
| 409 | `STALE_WRITE` | 기록 수정 시 `expectedUpdatedAt` 불일치 |
| 409 | `DUPLICATE_NAME` | 분야명 중복(`lower(trim(name))` 기준) |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | JSON이 아닌 변경 요청 |
| 422 | `VALIDATION_FAILED` | Zod 검증 실패, `fields`에 필드별 메시지 |
| 429 | `RATE_LIMITED` | 가입·로그인·재설정·테스트 계정 로그인 제한 초과. `Retry-After` 헤더 |
| 500 | `INTERNAL` | 그 외. 메시지에 내부 정보와 본문 데이터를 넣지 않는다 |

### 페이지네이션

- 페이지 번호 방식: `page`(1부터, 기본 1), 페이지 크기 20 고정.
- 응답: `{ "items": [...], "page": 1, "pageSize": 20, "total": 24, "totalPages": 2 }`.

## 2. 공통 타입

```ts
type ISODate = string;      // "2026-12-11"
type ISODateTime = string;  // "2026-12-11T03:20:00.000Z"
type CategoryColor = 'sage' | 'peach' | 'honey' | 'sky' | 'lavender' | 'rose' | 'teal' | 'clay';

type CategoryRef = { id: string; name: string; color: CategoryColor };
type TagRef = { id: string; name: string };

type EditorDocument = {
  type: 'doc';
  version: 1;
  blocks: EditorBlock[];    // BlockNote 블록의 부분집합(TECH_SPEC §4)
};

// children과 빈 props({})는 생략할 수 있다(빈 값으로 채움). 중첩은 8단계까지.
type EditorBlock = { id: string /* 1~100자 */; children: EditorBlock[] } & (
  | { type: 'paragraph' | 'bulletListItem' | 'quote'; props: {}; content: EditorInline[] }
  | { type: 'heading'; props: { level: 1 | 2 | 3 }; content: EditorInline[] }
  | { type: 'numberedListItem'; props: { start?: number /* 1 이상 정수 */ }; content: EditorInline[] }
  | { type: 'checkListItem'; props: { checked: boolean }; content: EditorInline[] }
  | { type: 'codeBlock'; props: { language: string /* 50자 이하 */ }; content: EditorText[] }  // styles는 {}
  | { type: 'divider'; props: {} }
);

type EditorText = {
  type: 'text';
  text: string;
  styles: { bold?: true; italic?: true; underline?: true; strike?: true; code?: true };  // 생략하면 {}
};
type EditorInline =
  | EditorText
  | { type: 'link'; href: string; content: EditorText[] };  // href는 http(s)·mailto 절대 주소만

type JournalSummary = {
  id: string;
  title: string;            // 빈 문자열 가능 (화면에서 "제목 없음")
  studyDate: ISODate;
  durationMinutes: number | null;
  category: CategoryRef | null;
  tags: TagRef[];
  understanding: { initial: number | null; current: number | null };
  review: { nextReviewDate: ISODate; overdueDays: number } | null;  // 일정 없으면 null
  updatedAt: ISODateTime;
};

// GET /api/journals 항목만 쓴다. 대시보드·복습 응답은 JournalSummary 그대로다.
type JournalListItem = JournalSummary & {
  snippet: string | null;   // q가 있고 본문에서 일치할 때만: 일치 부분 앞 20자·뒤 60자(줄바꿈·공백은 한 칸, 잘린 쪽은 …). 그 밖엔 null. 본문 전체는 보내지 않는다
};

type JournalDetail = JournalSummary & {
  content: EditorDocument;
  createdAt: ISODateTime;
  reviewSessions: ReviewSession[];   // 최신순
};

type ReviewSession = {
  id: string;
  reviewedAt: ISODateTime;
  understandingLevel: number | null;
  memo: string | null;
  nextReviewDate: ISODate | null;    // 복습 종료면 null
};
```

`understanding.current` = 이해도를 남긴 가장 최근 복습 세션의 값, 없으면 `initial`(D46). `overdueDays` = `max(0, 오늘(KST) - nextReviewDate)`.

## 3. 인증

Better Auth 핸들러: `/api/auth/[...all]`. 클라이언트는 Better Auth 클라이언트 SDK로 호출한다.

| 동작 | 경로 (Better Auth) | 비고 |
| --- | --- | --- |
| 이메일 가입 | `POST /api/auth/sign-up/email` | rate limit |
| 이메일 로그인 | `POST /api/auth/sign-in/email` | rate limit |
| OAuth 로그인 | `POST /api/auth/sign-in/social` | Google, GitHub. 프리뷰에서 비활성 |
| 로그아웃 | `POST /api/auth/sign-out` | 클라이언트는 `queryClient.clear()` |
| 재설정 메일 | `POST /api/auth/request-password-reset` | 존재 여부와 무관하게 같은 응답 |
| 비밀번호 재설정 | `POST /api/auth/reset-password` | |
| 비밀번호 변경 | `POST /api/auth/change-password` | 테스트 계정 403 |
| 연결 계정 목록 | `GET /api/auth/list-accounts` | |

경로는 Better Auth 1.7.30 기준으로 확인했다. 비밀번호 재설정 메일의 링크는 `GET /api/auth/reset-password/:token`이며 `/reset-password?token=...`으로 이동한다.

Better Auth의 429 응답은 Route Handler(`src/app/api/auth/[...all]/route.ts`)에서 공통 오류 형식 `RATE_LIMITED`와 `Retry-After` 헤더로 바꾼다. 그 밖의 인증 오류는 Better Auth 응답(`{ code, message }`)을 그대로 쓴다.

### 테스트 계정 로그인

`POST /api/demo/session` → 204, 테스트 계정 세션 쿠키 설정. 본문 없음. IP 기준 rate limit(1분 10회, 초과 시 429 `RATE_LIMITED`). 테스트 계정이 아직 없으면(로컬·새 DB) 시드해서 만든 뒤 로그인한다.

내부적으로 Better Auth 플러그인 경로(`POST /api/auth/demo/sign-in`, 응답 200)로 넘겨 세션 생성·쿠키 서명·rate limit을 Better Auth가 처리한다. 앱은 `/api/demo/session`만 쓴다.

### 테스트 계정 제한

테스트 계정 세션으로 아래 Better Auth 경로를 부르면 403 `{ "code": "DEMO_FORBIDDEN", "message": "테스트 계정에서는 할 수 없어요." }`(Better Auth 오류 형식). 공용 계정이라 다른 리뷰어에게 영향을 주는 세션 종료·계정 연결도 막는다(D59).

`/change-password`, `/change-email`, `/delete-user`, `/link-social`, `/unlink-account`, `/revoke-session`, `/revoke-sessions`, `/revoke-other-sessions`, `/list-sessions`, 그리고 `image`가 든 `/update-user`

앱 Route Handler(예. `DELETE /api/me`)는 `assertNotDemo(user)`로 403 `DEMO_FORBIDDEN`(공통 오류 형식)을 돌려준다. 표시 이름 변경(`/update-user`의 `name`만, `PATCH /api/me`)은 허용한다.

`/api/auth/demo/sign-in`을 직접 부르면 Better Auth 형식으로 응답한다. 테스트 계정을 불러오지 못하면 500 `{ "code": "INTERNAL" }`.

## 4. 기록

### `GET /api/journals`

| 쿼리 | 타입 | 설명 |
| --- | --- | --- |
| `page` | number | 기본 1 |
| `q` | string | 제목 **또는 본문** 부분 일치(`ILIKE`, 대소문자 무시, `%`·`_`는 글자 그대로), 앞뒤 공백 제거 후 1~100자. 비면 검색하지 않음. 휴지통 기록은 제외 |
| `from`, `to` | ISODate | 학습일 범위(포함). 하루만: 같은 날짜. 한쪽만 줄 수 있음. `from > to`면 400 |
| `categoryId` | UUID \| `"none"` | `"none"` = 미분류 |
| `tagId` | UUID | |
| `sort` | `"studyDate"` \| `"updatedAt"` | 기본 `studyDate` (내림차순) |

응답 200: `Paginated<JournalListItem>`. 같은 학습일 안에서는 `createdAt` 내림차순.

### `POST /api/journals`

```ts
type JournalInput = {
  title: string;                    // 0~200자, 앞뒤 공백 제거
  studyDate: ISODate;
  durationMinutes: number | null;   // 0~1440
  categoryId: string | null;
  tagNames: string[];               // 0~10개, 각 1~50자. 없는 태그는 생성(대소문자·공백 무시 중복 매칭)
  understandingLevel: number | null;
  content: EditorDocument;          // 직렬화 크기 1MB 이하
  review: { nextReviewDate: ISODate } | null;   // null = 복습 안 함
};
```

응답 201: `{ journal: JournalDetail; isFirstJournal: boolean }`. `isFirstJournal`이 true면 축하 카드를 보여준다.

`categoryId`가 내 분야가 아니거나 없으면 422 `VALIDATION_FAILED`, `fields.categoryId`(D45). PATCH도 같다.

`content`에 위에 없는 블록·props·스타일이나 허용하지 않은 링크가 있으면 422 `VALIDATION_FAILED`, `fields.content: "본문 형식이 올바르지 않아요."`. 어느 부분이 틀렸는지는 알려 주지 않는다. 1MB를 넘으면 `"본문이 너무 길어요."`. PATCH도 같다.

### `GET /api/journals/:id`

응답 200: `JournalDetail`.

### `PATCH /api/journals/:id`

본문: `Partial<JournalInput> & { expectedUpdatedAt: ISODateTime }`. `review`는 이 엔드포인트에서 받지 않는다(§6).

- `expectedUpdatedAt`이 현재 값과 다르면 409 `STALE_WRITE`, 본문 `{ error, current: { updatedAt } }`.
- `tagNames`를 보내면 태그 연결 전체를 교체한다.

응답 200: `JournalDetail`.

### `DELETE /api/journals/:id`

휴지통으로 옮긴다(`deleted_at` 기록, D75). 태그 연결·복습 일정·복습 이력은 그대로 남는다. 이미 휴지통에 있거나 없거나 남의 기록이면 404. 응답 204.

휴지통에 있는 기록은 이 문서의 다른 기록 API에서 모두 없는 기록(404)이다: `GET`·`PATCH /api/journals/:id`, 복습 일정 `PUT`·`DELETE`, 복습 세션 `POST`. 목록·캘린더·복습·대시보드·분석 집계에도 나오지 않고, 첫 기록·첫 복습 판정에서도 제외한다.

## 5. 캘린더

### `GET /api/calendar?month=2026-12`

```ts
type CalendarMonth = {
  month: string;   // "2026-12"
  days: { date: ISODate; count: number; totalMinutes: number; categoryColors: (CategoryColor | 'none')[] }[];
};
```

기록이 있는 날만 담는다. `categoryColors`는 그날 기록 순서대로 최대 3개, 화면의 +N은 `count`로 계산. 날짜 선택 시 목록은 `GET /api/journals?from=D&to=D`.

## 6. 복습

### `GET /api/reviews`

| 쿼리 | 값 |
| --- | --- |
| `tab` | `"today"` (지연 + 오늘 예정, 기본) \| `"upcoming"` (내일 이후) \| `"done"` (복습 이력) |
| `page` | `upcoming`, `done`만 |

- `today`: `{ items: JournalSummary[], overdueCount: number, todayCount: number, nextUpcomingDate: ISODate | null }`. 지연 먼저, 각 그룹은 예정일 오름차순. `nextUpcomingDate`는 내일 이후 가장 가까운 복습일(빈 상태의 "다음 예정일" 안내), 없으면 null.
- `upcoming`: `Paginated<JournalSummary>`, 예정일 오름차순. 주 단위 묶음은 클라이언트에서.
- `done`: `Paginated<{ session: ReviewSession; journal: { id: string; title: string; category: CategoryRef | null } }>`, `reviewedAt` 내림차순.

### `PUT /api/journals/:id/review-schedule`

본문 `{ "nextReviewDate": ISODate }`. 일정 생성 또는 변경(upsert). 응답 200 `{ nextReviewDate }`.

`nextReviewDate`가 오늘(KST)보다 이전이면 422 `VALIDATION_FAILED`, `fields.nextReviewDate`. 복습 완료(`POST …/review-sessions`)의 `nextReviewDate`도 같다. 기록이 내 것이 아니면 이 "오늘 이전" 검증보다 404가 먼저다. 날짜 형식 자체가 틀린 본문은 소유권 확인 전에 422다.

### `DELETE /api/journals/:id/review-schedule`

복습 안 함. 응답 204. 일정이 이미 없어도 204.

### `POST /api/journals/:id/review-sessions`

```ts
type ReviewSessionInput = {
  understandingLevel: number | null;
  memo: string | null;              // 0~1000자
  nextReviewDate: ISODate | null;   // null = 복습 끝내기
};
```

한 트랜잭션에서 세션 INSERT → 일정 upsert(날짜) 또는 삭제(null). 응답 201:

```ts
{ session: ReviewSession; isFirstReview: boolean }   // isFirstReview: 이 사용자의 첫 복습이면 true (축하 화면)
```

## 7. 대시보드

### `GET /api/dashboard`

```ts
type Dashboard = {
  isNewUser: boolean;   // 기록 0개
  today: { minutes: number; count: number };
  week: { minutes: number; daily: { date: ISODate; minutes: number; count: number }[] };  // 월~일 7개
  review: { todayCount: number; overdueCount: number; top: JournalSummary[] };            // 최대 3
  recent: JournalSummary[];  // 최대 5, createdAt 내림차순
};
```

## 8. 분석

### `GET /api/analytics`

| 쿼리 | 값 |
| --- | --- |
| `preset` | `"week"` \| `"month"` \| `"30d"` \| `"custom"` (기본 `week`) |
| `from`, `to` | `custom`일 때 필수, 최대 366일 |

- 기간: `week`는 이번 주 월~일, `month`는 이번 달 1일~말일, `30d`는 오늘 포함 30일, `custom`은 `from`~`to`(양 끝 포함). 날짜는 `APP_TIMEZONE` 기준.
- `previousRange`: 같은 길이의 직전 기간. `month`만 지난 달력월(`decisions.md` D52).
- `custom`인데 `from`·`to`가 없거나, `from > to`이거나, 366일을 넘으면 400 `BAD_REQUEST`. `custom`이 아니면 `from`·`to`는 무시한다.

```ts
type Totals = { minutes: number; studyDays: number; count: number };
type Analytics = {
  range: { from: ISODate; to: ISODate };
  previousRange: { from: ISODate; to: ISODate };
  totals: Totals;
  previous: Totals | null;        // 이전 기간 전체가 가입 전이면 null (비교 줄 숨김)
  daily: { date: ISODate; minutes: number; count: number }[];   // 범위의 모든 날짜, 빈 날 0
  byCategory: { category: CategoryRef | null; minutes: number; ratio: number; count: number }[];  // null = 미분류, minutes 내림차순
};
```

- `minutes`는 `durationMinutes`가 있는 기록만 합산. `studyDays`와 `count`는 시간 미입력 기록도 포함(`TECH_SPEC.md` §8).
- `ratio`는 0~1, 0.001 단위. 합이 1이 되도록 최대 잔여 방식으로 반올림. 기간 학습 시간이 0이면 모두 0.
- `byCategory` 정렬: `minutes` 내림차순 → `count` 내림차순 → 미분류는 같은 순위의 맨 뒤 → 이름순. 기간에 기록이 없는 분야는 넣지 않는다.
- `previous`: `previousRange.to`가 가입일(`APP_TIMEZONE` 기준)보다 앞이면 `null`.
- 증감률 계산과 0 나누기 처리는 클라이언트 표시 로직에서(`previous` 값이 0이면 "-").

## 9. 분야·태그

### `GET /api/categories`

응답 200: `(CategoryRef & { journalCount: number })[]`, 이름순.

### `POST /api/categories`

본문 `{ name: string (1~50자), color: CategoryColor }`. 중복이면 409 `DUPLICATE_NAME`. 응답 201 `CategoryRef`.

### `PATCH /api/categories/:id`

본문 `{ name?, color? }`. 응답 200 `CategoryRef`.

### `DELETE /api/categories/:id`

연결된 기록은 미분류(`category_id = NULL`). 응답 204.

### `GET /api/tags?q=re`

자동완성. 이름 앞부분 일치(대소문자 무시) 최대 10개, 이름순. `q`는 50자 이하이고 생략하거나 비우면 이름순 처음 10개를 준다(목록 필터의 태그 선택용). 응답 200 `TagRef[]`. 태그 생성은 기록 저장의 `tagNames`로만 한다. 태그 관리 화면과 삭제 API는 MVP 범위 밖이다.

## 10. 계정

| 메서드 | 경로 | 본문 | 응답 |
| --- | --- | --- | --- |
| GET | `/api/me` | — | `{ id, email, name, isDemo, hasPassword }` |
| PATCH | `/api/me` | `{ name: string (1~30자) }` | 200 `me`. 테스트 계정 허용 |
| DELETE | `/api/me` | `{ confirmEmail: string }` | 204, 세션 종료. 이메일 불일치 422, 테스트 계정 403 |

## 11. 크론

### `GET /api/cron/demo-reset`

Vercel Cron 전용. `Authorization: Bearer ${CRON_SECRET}`가 아니면 401(`CRON_SECRET`이 비어 있으면 항상 401). 테스트 계정 데이터를 지우고 시드를 다시 넣는다. 프로덕션에서만 스케줄 등록(`vercel.json`, 매일 04:00 KST = `0 19 * * *` UTC). 응답 200 `{ ok: true }`.

- 지우는 것: 기록(태그 연결·복습 일정·복습 이력 CASCADE), 분야, 태그, 연결된 OAuth 계정. 이름·프로필 이미지·가입일은 시드 값으로 되돌린다.
- 남기는 것: 세션. 보던 리뷰어가 끊기지 않는다.
- 시드 날짜는 리셋 시점의 오늘(KST) 기준 상대 날짜다. 로컬·프리뷰는 `pnpm db:seed`로 같은 리셋을 실행한다.
- 휴지통에 있는 기록도 함께 지워진다.

### `GET /api/cron/trash-purge`

Vercel Cron 전용. 인증은 `demo-reset`과 같다(`Authorization: Bearer ${CRON_SECRET}`가 아니면 401, 비밀이 비어 있으면 항상 401). 보관 기간이 지난 휴지통 기록을 **모든 사용자에 걸쳐** 영구 삭제한다(태그 연결·복습 일정·복습 이력 CASCADE). 크론에는 사용자 컨텍스트가 없어 `userId` 없이 동작하는 유일한 경로다. 스케줄은 `vercel.json`(매일 04:00 KST = `0 19 * * *` UTC).

- 대상: 삭제일(KST 날짜) + 30일 < 오늘(KST 날짜), 곧 `daysLeft < 0`인 기록. 삭제일 + 30일 당일까지는 남는다.
- 응답 200 `{ ok: true, purged: number }`. 실패하면 500 `INTERNAL`(로그에는 오류 이름만 남긴다).

## 12. TanStack Query 키와 무효화

| 키 | 데이터 |
| --- | --- |
| `['me']` | 계정 |
| `['journals', 'list', params]` | 목록 |
| `['journals', 'detail', id]` | 상세 |
| `['calendar', month]` | 캘린더 |
| `['reviews', tab, page]` | 복습 |
| `['dashboard']` | 대시보드 |
| `['analytics', params]` | 분석 |
| `['categories']` | 분야 |
| `['tags', q]` | 태그 자동완성 |
| `['trash', page]` | 휴지통 목록 |

| 변경 | 무효화 |
| --- | --- |
| 기록 생성·수정 | `journals`, `calendar`, `reviews`, `dashboard`, `analytics`, `categories`(기록 수), `tags` |
| 휴지통 이동·복원·영구 삭제·비우기 | 위와 같음 + `trash` |
| 복습 일정 변경·복습 완료 | `journals`, `reviews`, `dashboard` |
| 분야 생성·수정 | `categories`, `journals`, `calendar`, `analytics` |
| 분야 삭제 | 위와 같음 + `dashboard` |
| 이름 변경 | `me` |
| 로그아웃·계정 삭제, 조회 401로 로그인 화면 이동 | `queryClient.clear()` |

query key에는 사용자 ID를 넣지 않는다. QueryClient는 브라우저 세션마다 만들고, 로그아웃 시 비운다(`TECH_SPEC.md` §6).

## 13. 휴지통

삭제한 기록은 30일 동안 휴지통에 보관한다(D75). 기록을 휴지통으로 옮기는 API는 `DELETE /api/journals/:id`(§4)다. 모든 엔드포인트는 세션이 없으면 401이고, 다른 사용자의 기록은 404다. 테스트 계정도 쓸 수 있다.

```ts
type TrashItem = {
  id: string;
  title: string;        // 빈 문자열이면 화면에서 "제목 없음"
  studyDate: ISODate;
  deletedAt: ISODateTime;
  daysLeft: number;     // 영구 삭제까지 남은 일수(KST 날짜 기준). 삭제한 날 30, 0이면 오늘까지 보관
};
```

`daysLeft` = 30 − (오늘(KST) − 삭제일(KST)). 시각이 아니라 날짜 차이로 센다.

### `GET /api/trash?page=1`

내 휴지통, 삭제 시각 내림차순. 응답 200 `Paginated<TrashItem>`(§1 "페이지네이션"). `page`가 1 이상의 정수가 아니면 400.

### `POST /api/trash/:id/restore`

휴지통에서 꺼낸다. 태그·분야·복습 일정·복습 이력이 그대로 돌아온다. 응답 204. 휴지통에 없는 기록(살아 있는 기록 포함)·없는 기록·남의 기록은 404.

### `DELETE /api/trash/:id`

영구 삭제. 태그 연결·복습 일정·복습 이력 CASCADE. 응답 204. 휴지통에 없는 기록(살아 있는 기록 포함)·없는 기록·남의 기록은 404.

### `DELETE /api/trash`

내 휴지통을 비운다(영구 삭제). 비어 있어도 응답 204. 다른 사용자의 휴지통과 살아 있는 기록은 건드리지 않는다.

기간이 지난 기록을 지우는 크론은 `GET /api/cron/trash-purge`(§11)다.
