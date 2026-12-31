import {
  journalListQuerySchema,
  type JournalListQuery,
} from "@/lib/validations/journal";

/**
 * 목록 조건의 원천은 URL searchParams다(TECH_SPEC §6, D22). 서버 prefetch,
 * useSuspenseQuery의 query key, 링크가 모두 이 함수들을 거쳐 같은 조건을 쓴다.
 */

type RawParams =
  URLSearchParams | Record<string, string | string[] | undefined>;

type ListFilters = Partial<Omit<JournalListQuery, "page">>;

const KEYS = [
  "q",
  "from",
  "to",
  "categoryId",
  "tagId",
  "sort",
  "page",
] as const;

const DEFAULT_PARAMS = journalListQuerySchema.parse({});

function read(raw: RawParams, key: string) {
  if (raw instanceof URLSearchParams) return raw.get(key) ?? undefined;
  const value = raw[key];
  return Array.isArray(value) ? value[0] : value;
}

/** URL → 목록 조건. 잘못된 URL은 기본 조건으로 본다. */
export function parseListParams(raw: RawParams): JournalListQuery {
  const parsed = journalListQuerySchema.safeParse(
    Object.fromEntries(KEYS.map((key) => [key, read(raw, key)])),
  );
  return parsed.success ? parsed.data : DEFAULT_PARAMS;
}

/** 목록 조건 → searchParams. 기본값(1페이지, 학습일순)은 넣지 않는다. */
export function toSearchParams(params: JournalListQuery) {
  const search = new URLSearchParams();
  for (const key of KEYS) {
    const value = params[key];
    if (value !== undefined && value !== DEFAULT_PARAMS[key]) {
      search.set(key, String(value));
    }
  }
  return search;
}

export function listHref(params: JournalListQuery) {
  const search = toSearchParams(params).toString();
  return search ? `/journal?${search}` : "/journal";
}

/** 필터·검색·정렬을 바꾸면 1페이지로 돌아간다(TECH_SPEC §6.1). undefined는 해제. */
export function withFilters(
  params: JournalListQuery,
  patch: ListFilters,
): JournalListQuery {
  return { ...params, ...patch, page: 1 };
}

export function hasFilters({
  q,
  from,
  to,
  categoryId,
  tagId,
}: JournalListQuery) {
  return [q, from, to, categoryId, tagId].some((value) => value !== undefined);
}

/** 검색·기간·분야·태그를 지운다. 정렬은 필터가 아니라 유지한다. */
export function clearFilters(params: JournalListQuery): JournalListQuery {
  return { ...DEFAULT_PARAMS, sort: params.sort };
}
