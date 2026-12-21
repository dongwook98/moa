import { describe, expect, it } from "vitest";

import {
  DELETE as deleteRoute,
  GET as getRoute,
  PATCH as patchRoute,
} from "@/app/api/journals/[id]/route";
import {
  GET as listRoute,
  POST as createRoute,
} from "@/app/api/journals/route";
import { db } from "@/lib/db";
import { isoDateToDbDate } from "@/lib/dates";
import type { Paginated } from "@/lib/pagination";
import type { JournalInput } from "@/lib/validations/journal";
import {
  findOrCreateTagIds,
  replaceJournalTags,
} from "@/server/repositories/journal-repository";
import { backfillContentText } from "@/server/services/content-text-backfill";
import type {
  JournalDetail,
  JournalListItem,
  JournalSummary,
} from "@/server/services/journal-view";

import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
  type ErrorBody,
} from "./helpers";

/** 409 STALE_WRITE는 error 옆에 current를 함께 보낸다(docs/API.md §4). */
type JournalErrorBody = ErrorBody & { current?: { updatedAt: string } };
type Res<T> = T & Partial<JournalErrorBody>;

const noParams = routeContext({});
const MISSING_ID = "00000000-0000-4000-8000-000000000000";

function input(overrides: Partial<JournalInput> = {}): JournalInput {
  return {
    title: "클로저 정리",
    studyDate: "2026-12-11",
    durationMinutes: 60,
    categoryId: null,
    tagNames: [],
    understandingLevel: 3,
    content: {
      type: "doc",
      version: 1,
      blocks: [
        {
          id: "b1",
          type: "paragraph",
          props: {},
          content: [{ type: "text", text: "본문", styles: {} }],
          children: [],
        },
      ],
    },
    review: null,
    ...overrides,
  };
}

async function createJournal(user: TestUser | undefined, body: unknown) {
  return readJson<Res<{ journal: JournalDetail; isFirstJournal: boolean }>>(
    await createRoute(
      apiRequest("/api/journals", { method: "POST", user, body }),
      noParams,
    ),
  );
}

async function listJournals(user: TestUser, query = "") {
  return readJson<Res<Paginated<JournalListItem>>>(
    await listRoute(apiRequest(`/api/journals${query}`, { user }), noParams),
  );
}

async function getJournal(user: TestUser, id: string) {
  return readJson<Res<JournalDetail>>(
    await getRoute(
      apiRequest(`/api/journals/${id}`, { user }),
      routeContext({ id }),
    ),
  );
}

async function patchJournal(user: TestUser, id: string, body: unknown) {
  return readJson<Res<JournalDetail>>(
    await patchRoute(
      apiRequest(`/api/journals/${id}`, { method: "PATCH", user, body }),
      routeContext({ id }),
    ),
  );
}

async function deleteJournal(user: TestUser, id: string) {
  return readJson<JournalErrorBody | null>(
    await deleteRoute(
      apiRequest(`/api/journals/${id}`, { method: "DELETE", user }),
      routeContext({ id }),
    ),
  );
}

async function createCategory(user: TestUser, name = "JavaScript") {
  return db.category.create({
    data: { userId: user.id, name, color: "sage" },
  });
}

async function created(user: TestUser, overrides: Partial<JournalInput> = {}) {
  const res = await createJournal(user, input(overrides));
  expect(res.status).toBe(201);
  return res.body.journal;
}

describe("POST /api/journals", () => {
  it("세션이 없으면 401", async () => {
    const res = await createJournal(undefined, input());
    expect(res.status).toBe(401);
  });

  it("기록을 만들고 상세를 돌려준다. 첫 기록일 때만 isFirstJournal", async () => {
    const user = await createTestUser();
    const category = await createCategory(user);

    const first = await createJournal(
      user,
      input({
        title: "  클로저 정리  ",
        categoryId: category.id,
        tagNames: ["JavaScript", "함수"],
        understandingLevel: 2,
        review: { nextReviewDate: "2026-12-14" },
      }),
    );
    expect(first.status).toBe(201);
    expect(first.body.isFirstJournal).toBe(true);
    expect(first.body.journal).toMatchObject({
      title: "클로저 정리",
      studyDate: "2026-12-11",
      durationMinutes: 60,
      category: { id: category.id, name: "JavaScript", color: "sage" },
      tags: [{ name: "JavaScript" }, { name: "함수" }],
      understanding: { initial: 2, current: 2 },
      review: { nextReviewDate: "2026-12-14" },
      content: input().content,
      reviewSessions: [],
    });

    const second = await createJournal(user, input());
    expect(second.body.isFirstJournal).toBe(false);
    expect(second.body.journal).toMatchObject({
      category: null,
      tags: [],
      review: null,
    });
  });

  it("빈 제목도 저장한다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { title: "   " });
    expect(journal.title).toBe("");
  });

  it("태그는 대소문자·앞뒤 공백을 무시하고 기존 태그에 연결하며 처음 표기를 유지한다", async () => {
    const user = await createTestUser();
    const first = await created(user, { tagNames: ["JavaScript"] });
    const second = await created(user, {
      tagNames: [" javascript ", "React", "REACT"],
    });

    expect(second.tags.map((tag) => tag.name)).toEqual(["JavaScript", "React"]);
    expect(second.tags[0].id).toBe(first.tags[0].id);
    expect(await db.tag.count({ where: { userId: user.id } })).toBe(2);
  });

  it("태그 이름이 같아도 사용자마다 따로 만든다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const a = await created(alice, { tagNames: ["CS"] });
    const b = await created(bob, { tagNames: ["CS"] });
    expect(a.tags[0].id).not.toBe(b.tags[0].id);
  });

  it("다른 사용자의 분야나 없는 분야를 넣으면 422", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobCategory = await createCategory(bob);

    for (const categoryId of [bobCategory.id, MISSING_ID]) {
      const res = await createJournal(alice, input({ categoryId }));
      expect(res.status).toBe(422);
      expect(res.body.error?.code).toBe("VALIDATION_FAILED");
      expect(res.body.error?.fields).toHaveProperty("categoryId");
    }
    expect(await db.journal.count()).toBe(0);
  });

  it("잘못된 입력은 필드별 메시지와 함께 422", async () => {
    const user = await createTestUser();
    const res = await createJournal(user, {
      ...input(),
      title: "가".repeat(201),
      durationMinutes: -1,
      understandingLevel: 6,
    });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error?.fields ?? {}).sort()).toEqual([
      "durationMinutes",
      "title",
      "understandingLevel",
    ]);
  });
});

describe("본문 문서(TASK-004)", () => {
  const richContent: JournalInput["content"] = {
    type: "doc",
    version: 1,
    blocks: [
      {
        id: "h",
        type: "heading",
        props: { level: 2 },
        content: [{ type: "text", text: "오늘 배운 내용", styles: {} }],
        children: [],
      },
      {
        id: "l",
        type: "bulletListItem",
        props: {},
        content: [
          { type: "text", text: "클로저", styles: { bold: true } },
          {
            type: "link",
            href: "https://developer.mozilla.org/",
            content: [{ type: "text", text: "MDN", styles: {} }],
          },
        ],
        children: [
          {
            id: "c",
            type: "checkListItem",
            props: { checked: true },
            content: [{ type: "text", text: "예제 풀기", styles: {} }],
            children: [],
          },
        ],
      },
      {
        id: "code",
        type: "codeBlock",
        props: { language: "typescript" },
        content: [{ type: "text", text: "const a = 1;", styles: {} }],
        children: [],
      },
      { id: "d", type: "divider", props: {}, children: [] },
    ],
  };

  it("저장한 문서를 같은 구조로 다시 준다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { content: richContent });
    const res = await getJournal(user, journal.id);
    expect(res.status).toBe(200);
    expect(res.body.content).toEqual(richContent);
  });

  it("빈 문서를 저장하고 수정으로 본문을 바꿀 수 있다", async () => {
    const user = await createTestUser();
    const journal = await created(user, {
      content: { type: "doc", version: 1, blocks: [] },
    });
    expect(journal.content.blocks).toEqual([]);
    const res = await patchJournal(user, journal.id, {
      content: richContent,
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(200);
    expect(res.body.content).toEqual(richContent);
  });

  it.each([
    ["허용하지 않은 블록", { id: "i", type: "image", props: { url: "x" } }],
    [
      "javascript: 링크",
      {
        id: "p",
        type: "paragraph",
        content: [{ type: "link", href: "javascript:alert(1)", content: [] }],
      },
    ],
  ])("%s가 있으면 422 fields.content", async (_, block) => {
    const user = await createTestUser();
    const res = await createJournal(user, {
      ...input(),
      content: { type: "doc", version: 1, blocks: [block] },
    });
    expect(res.status).toBe(422);
    expect(res.body.error?.fields).toEqual({
      content: "본문 형식이 올바르지 않아요.",
    });
  });
});

describe("GET /api/journals", () => {
  it("내 기록만, 학습일 내림차순 → 같은 날은 최근 작성 순으로 준다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const older = await created(alice, { title: "A", studyDate: "2026-12-09" });
    const sameDayFirst = await created(alice, { title: "B" });
    const sameDaySecond = await created(alice, { title: "C" });
    await created(bob, { title: "남의 기록" });

    const res = await listJournals(alice);
    expect(res.status).toBe(200);
    expect(res.body.items.map((item) => item.id)).toEqual([
      sameDaySecond.id,
      sameDayFirst.id,
      older.id,
    ]);
    expect(res.body).toMatchObject({
      page: 1,
      pageSize: 20,
      total: 3,
      totalPages: 1,
    });
  });

  it("20개씩 페이지를 나눈다", async () => {
    const user = await createTestUser();
    await db.journal.createMany({
      data: Array.from({ length: 21 }, (_, i) => ({
        userId: user.id,
        title: `기록 ${i}`,
        studyDate: isoDateToDbDate(`2026-11-${String(i + 1).padStart(2, "0")}`),
        content: { type: "doc", version: 1, blocks: [] },
      })),
    });

    const page1 = await listJournals(user);
    const page2 = await listJournals(user, "?page=2");
    expect(page1.body.items).toHaveLength(20);
    expect(page1.body.items[0].title).toBe("기록 20");
    expect(page2.body.items.map((item) => item.title)).toEqual(["기록 0"]);
    expect(page2.body).toMatchObject({ page: 2, total: 21, totalPages: 2 });
  });

  it("잘못된 쿼리 값은 400", async () => {
    const user = await createTestUser();
    for (const query of [
      "?page=0",
      "?from=2026-12-12&to=2026-12-11",
      "?categoryId=abc",
      "?sort=title",
      `?q=${"가".repeat(101)}`,
    ]) {
      const res = await listJournals(user, query);
      expect(res.status, query).toBe(400);
      expect(res.body.error?.code).toBe("BAD_REQUEST");
    }
  });
});

describe("GET /api/journals 탐색", () => {
  const titles = (res: { body: Paginated<JournalSummary> }) =>
    res.body.items.map((item) => item.title);

  it("제목 부분 일치는 대소문자를 무시하고, %·_·\\는 글자 그대로 찾는다", async () => {
    const user = await createTestUser();
    await created(user, { title: "React 훅 정리" });
    await created(user, { title: "react-query 캐시" });
    await created(user, { title: "100% 이해" });
    await created(user, { title: "snake_case 규칙" });
    await created(user, { title: "C:\\Users 경로" });
    await created(user, { title: "Vue" });

    expect(titles(await listJournals(user, "?q=REACT")).sort()).toEqual(
      ["React 훅 정리", "react-query 캐시"].sort(),
    );
    expect(titles(await listJournals(user, "?q=%25"))).toEqual(["100% 이해"]);
    expect(titles(await listJournals(user, "?q=_"))).toEqual([
      "snake_case 규칙",
    ]);
    expect(titles(await listJournals(user, "?q=%5C"))).toEqual([
      "C:\\Users 경로",
    ]);
    expect(titles(await listJournals(user, "?q=%20%20"))).toHaveLength(6);
  });

  it("학습일 범위는 양 끝을 포함하고, 하루만 고를 수 있다", async () => {
    const user = await createTestUser();
    for (const day of [
      "2026-11-30",
      "2026-12-01",
      "2026-12-15",
      "2026-12-16",
    ]) {
      await created(user, { title: day, studyDate: day });
    }

    expect(
      titles(await listJournals(user, "?from=2026-12-01&to=2026-12-15")),
    ).toEqual(["2026-12-15", "2026-12-01"]);
    expect(
      titles(await listJournals(user, "?from=2026-12-15&to=2026-12-15")),
    ).toEqual(["2026-12-15"]);
    expect(titles(await listJournals(user, "?from=2026-12-15"))).toEqual([
      "2026-12-16",
      "2026-12-15",
    ]);
    expect(titles(await listJournals(user, "?to=2026-11-30"))).toEqual([
      "2026-11-30",
    ]);
  });

  it("하루 범위로 걸러도 다른 사용자의 같은 날 기록은 나오지 않는다", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    await created(user, { title: "내 기록", studyDate: "2026-12-15" });
    await created(other, { title: "남의 기록", studyDate: "2026-12-15" });

    expect(
      titles(await listJournals(user, "?from=2026-12-15&to=2026-12-15")),
    ).toEqual(["내 기록"]);
  });

  it("분야 필터와 미분류(none)", async () => {
    const user = await createTestUser();
    const js = await createCategory(user, "JavaScript");
    const cs = await createCategory(user, "CS");
    await created(user, { title: "JS", categoryId: js.id });
    await created(user, { title: "CS", categoryId: cs.id });
    await created(user, { title: "미분류", categoryId: null });

    expect(titles(await listJournals(user, `?categoryId=${js.id}`))).toEqual([
      "JS",
    ]);
    expect(titles(await listJournals(user, "?categoryId=none"))).toEqual([
      "미분류",
    ]);
  });

  it("태그 필터", async () => {
    const user = await createTestUser();
    await created(user, { title: "둘 다", tagNames: ["함수", "클로저"] });
    await created(user, { title: "함수만", tagNames: ["함수"] });
    await created(user, { title: "태그 없음" });
    const [tag] = await db.tag.findMany({
      where: { userId: user.id, name: "클로저" },
    });

    expect(titles(await listJournals(user, `?tagId=${tag.id}`))).toEqual([
      "둘 다",
    ]);
  });

  it("다른 사용자의 분야·태그로 걸러도 남의 기록은 나오지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobCategory = await createCategory(bob);
    await created(bob, { categoryId: bobCategory.id, tagNames: ["비밀"] });
    await created(alice, { tagNames: ["비밀"] });
    const [bobTag] = await db.tag.findMany({ where: { userId: bob.id } });

    for (const query of [
      `?categoryId=${bobCategory.id}`,
      `?tagId=${bobTag.id}`,
    ]) {
      const res = await listJournals(alice, query);
      expect(res.status).toBe(200);
      expect(res.body.total, query).toBe(0);
    }
    expect((await listJournals(alice, "?categoryId=none")).body.total).toBe(1);
  });

  it("조건을 함께 쓰면 모두 만족하는 기록만, total도 걸러진 개수다", async () => {
    const user = await createTestUser();
    const js = await createCategory(user, "JavaScript");
    const match = {
      title: "클로저 복습",
      studyDate: "2026-12-10",
      categoryId: js.id,
      tagNames: ["함수"],
    };
    await created(user, match);
    await created(user, { ...match, title: "스코프" });
    await created(user, { ...match, studyDate: "2026-11-01" });
    await created(user, { ...match, categoryId: null });
    await created(user, { ...match, tagNames: [] });
    const [tag] = await db.tag.findMany({ where: { userId: user.id } });

    const res = await listJournals(
      user,
      `?q=클로저&from=2026-12-01&to=2026-12-31&categoryId=${js.id}&tagId=${tag.id}`,
    );
    expect(titles(res)).toEqual(["클로저 복습"]);
    expect(res.body).toMatchObject({ total: 1, totalPages: 1 });
  });

  it("최근 수정순으로 정렬할 수 있다", async () => {
    const user = await createTestUser();
    const old = await created(user, {
      title: "옛 기록",
      studyDate: "2026-11-01",
    });
    await created(user, { title: "새 기록", studyDate: "2026-12-11" });
    const patched = await patchJournal(user, old.id, {
      title: "옛 기록(수정)",
      expectedUpdatedAt: old.updatedAt,
    });
    expect(patched.status).toBe(200);

    expect(titles(await listJournals(user, "?sort=updatedAt"))).toEqual([
      "옛 기록(수정)",
      "새 기록",
    ]);
    expect(titles(await listJournals(user, "?sort=studyDate"))).toEqual([
      "새 기록",
      "옛 기록(수정)",
    ]);
  });

  it("걸러진 결과도 20개씩 나눈다", async () => {
    const user = await createTestUser();
    await db.journal.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        userId: user.id,
        title: i % 5 === 4 ? `기타 ${i}` : `알고리즘 ${i}`,
        studyDate: isoDateToDbDate(`2026-11-${String(i + 1).padStart(2, "0")}`),
        content: { type: "doc", version: 1, blocks: [] },
      })),
    });

    const page2 = await listJournals(user, "?q=알고리즘&page=2");
    expect(page2.body).toMatchObject({ page: 2, total: 20, totalPages: 1 });
    expect(page2.body.items).toEqual([]);
    const page1 = await listJournals(user, "?q=알고리즘");
    expect(page1.body.items).toHaveLength(20);
  });
});

function bodyOf(...paragraphs: string[]): JournalInput["content"] {
  return {
    type: "doc",
    version: 1,
    blocks: paragraphs.map((text, index) => ({
      id: `p${index}`,
      type: "paragraph" as const,
      props: {},
      content: [{ type: "text" as const, text, styles: {} }],
      children: [],
    })),
  };
}

describe("GET /api/journals 본문 검색(TASK-029)", () => {
  const titles = (res: { body: Paginated<JournalListItem> }) =>
    res.body.items.map((item) => item.title).sort();
  const q = (value: string) => `?q=${encodeURIComponent(value)}`;

  it("본문에만 있는 한글 두 글자 단어로 찾고, 제목 검색도 그대로 된다", async () => {
    const user = await createTestUser();
    await created(user, {
      title: "자료구조",
      content: bodyOf(
        "오늘은 스택과 큐를 배웠다",
        "클로저는 스코프를 기억한다",
      ),
    });
    await created(user, { title: "클로저 정리", content: bodyOf("다른 내용") });
    await created(user, { title: "무관", content: bodyOf("아무 말") });

    expect(titles(await listJournals(user, q("스택")))).toEqual(["자료구조"]);
    expect(titles(await listJournals(user, q("클로저")))).toEqual([
      "자료구조",
      "클로저 정리",
    ]);
    // 블록 사이는 줄바꿈이라 블록을 가로지르는 일치는 없다.
    expect(titles(await listJournals(user, q("배웠다클로저")))).toEqual([]);
  });

  it("본문 일치 항목은 snippet을, 제목만 일치하거나 q가 없으면 null을 준다", async () => {
    const user = await createTestUser();
    await created(user, {
      title: "자료구조",
      content: bodyOf("오늘은 Stack과 큐를 배웠다"),
    });
    await created(user, { title: "스택 메모", content: bodyOf("다른 내용") });

    const hit = await listJournals(user, q("stack"));
    expect(hit.body.items).toHaveLength(1);
    expect(hit.body.items[0]).toMatchObject({
      title: "자료구조",
      snippet: "오늘은 Stack과 큐를 배웠다",
    });
    expect(hit.body.items[0]).not.toHaveProperty("contentText");

    const titleOnly = await listJournals(user, q("스택"));
    expect(titleOnly.body.items.map((i) => [i.title, i.snippet])).toEqual([
      ["스택 메모", null],
    ]);

    const noQuery = await listJournals(user);
    expect(noQuery.body.items.map((i) => i.snippet)).toEqual([null, null]);
  });

  it("%·_는 본문에서도 글자 그대로 찾는다", async () => {
    const user = await createTestUser();
    await created(user, { title: "a", content: bodyOf("할인 50% 적용") });
    await created(user, { title: "b", content: bodyOf("snake_case") });
    await created(user, {
      title: "c",
      content: bodyOf("50 percent, snakeXcase"),
    });

    expect(titles(await listJournals(user, q("50%")))).toEqual(["a"]);
    expect(titles(await listJournals(user, q("e_c")))).toEqual(["b"]);
  });

  it("수정하면 바뀐 본문으로 바로 검색되고 이전 본문으로는 안 나온다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { content: bodyOf("옛날 문장") });
    expect(titles(await listJournals(user, q("옛날")))).toHaveLength(1);

    const res = await patchJournal(user, journal.id, {
      content: bodyOf("새로운 문장"),
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(200);

    expect(titles(await listJournals(user, q("옛날")))).toEqual([]);
    expect(titles(await listJournals(user, q("새로운")))).toHaveLength(1);
  });

  it("제목만 고쳐도 본문 검색은 유지된다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { content: bodyOf("유지될 문장") });
    await patchJournal(user, journal.id, {
      title: "새 제목",
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(titles(await listJournals(user, q("유지될")))).toEqual(["새 제목"]);
  });

  it("휴지통 기록과 다른 사용자의 기록은 본문으로도 찾지 못한다", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    const trashed = await created(user, { content: bodyOf("비밀 키워드") });
    await created(other, { content: bodyOf("비밀 키워드") });
    expect(titles(await listJournals(user, q("비밀")))).toHaveLength(1);

    await deleteJournal(user, trashed.id);
    expect(titles(await listJournals(user, q("비밀")))).toEqual([]);
    expect((await listJournals(other, q("비밀"))).body.total).toBe(1);
  });

  it("content_text는 링크 글자와 하위 블록까지 이어 저장한다", async () => {
    const user = await createTestUser();
    const journal = await created(user, {
      content: {
        type: "doc",
        version: 1,
        blocks: [
          {
            id: "a",
            type: "paragraph",
            props: {},
            content: [
              { type: "text", text: "굵게", styles: { bold: true } },
              { type: "text", text: "글자", styles: {} },
              {
                type: "link",
                href: "https://example.com",
                content: [{ type: "text", text: "링크", styles: {} }],
              },
            ],
            children: [
              {
                id: "b",
                type: "paragraph",
                props: {},
                content: [{ type: "text", text: "자식", styles: {} }],
                children: [],
              },
            ],
          },
        ],
      },
    });
    const row = await db.journal.findUniqueOrThrow({
      where: { id: journal.id },
      select: { contentText: true },
    });
    expect(row.contentText).toBe("굵게글자링크\n자식");
  });
});

describe("content_text 백필(TASK-029)", () => {
  it("비어 있는 content_text를 채워 기존 기록도 본문으로 찾고, 수정 시각은 바꾸지 않는다", async () => {
    const user = await createTestUser();
    const journal = await created(user, {
      title: "옛 기록",
      content: bodyOf("백필 전에는 찾을 수 없던 문장"),
    });
    // 마이그레이션 직후 상태: 컬럼 기본값 ''
    await db.journal.updateMany({
      where: { id: journal.id },
      data: { contentText: "", updatedAt: new Date(journal.updatedAt) },
    });
    expect(
      (await listJournals(user, `?q=${encodeURIComponent("찾을 수 없던")}`))
        .body.items,
    ).toHaveLength(0);

    const first = await backfillContentText();
    expect(first.updated).toBeGreaterThanOrEqual(1);

    const found = await listJournals(
      user,
      `?q=${encodeURIComponent("찾을 수 없던")}`,
    );
    expect(found.body.items.map((i) => i.id)).toEqual([journal.id]);
    expect(found.body.items[0].updatedAt).toBe(journal.updatedAt);

    // 멱등: 다시 돌리면 바꿀 것이 없다.
    expect((await backfillContentText()).updated).toBe(0);
  });
});

describe("GET /api/journals/:id", () => {
  it("내 기록 상세를 준다", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    const res = await getJournal(user, journal.id);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(journal);
  });

  it("다른 사용자의 기록, 없는 기록, UUID가 아닌 id는 404", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobJournal = await created(bob);

    for (const id of [bobJournal.id, MISSING_ID, "not-a-uuid"]) {
      const res = await getJournal(alice, id);
      expect(res.status).toBe(404);
      expect(res.body.error?.code).toBe("NOT_FOUND");
    }
  });
});

describe("PATCH /api/journals/:id", () => {
  it("보낸 필드만 고치고 수정 시각을 바꾼다. tagNames는 연결 전체를 교체한다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { tagNames: ["A", "B"] });

    const res = await patchJournal(user, journal.id, {
      title: "새 제목",
      tagNames: ["B", "C"],
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      title: "새 제목",
      studyDate: journal.studyDate,
      durationMinutes: journal.durationMinutes,
      tags: [{ name: "B" }, { name: "C" }],
    });
    expect(res.body.updatedAt).not.toBe(journal.updatedAt);
    // 연결이 끊긴 태그 자체는 남는다(태그 관리는 TASK-006).
    expect(await db.tag.count({ where: { userId: user.id } })).toBe(3);
  });

  it("태그만 바꿔도 수정 시각이 바뀐다", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    const res = await patchJournal(user, journal.id, {
      tagNames: ["새 태그"],
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(200);
    expect(res.body.updatedAt).not.toBe(journal.updatedAt);
  });

  it("불러온 뒤 다른 곳에서 수정됐으면 409와 현재 수정 시각을 준다", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    const firstSave = await patchJournal(user, journal.id, {
      title: "탭 1",
      expectedUpdatedAt: journal.updatedAt,
    });

    const staleSave = await patchJournal(user, journal.id, {
      title: "탭 2",
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(staleSave.status).toBe(409);
    expect(staleSave.body.error?.code).toBe("STALE_WRITE");
    expect(staleSave.body.current).toEqual({
      updatedAt: firstSave.body.updatedAt,
    });
    expect((await getJournal(user, journal.id)).body.title).toBe("탭 1");
  });

  it("409면 본문·태그도 앞선 저장 그대로이고 새 태그를 만들지 않는다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { tagNames: ["A"] });
    const firstContent = input({
      content: {
        type: "doc",
        version: 1,
        blocks: [
          {
            id: "b1",
            type: "paragraph",
            props: {},
            content: [{ type: "text", text: "탭 1 본문", styles: {} }],
            children: [],
          },
        ],
      },
    }).content;
    await patchJournal(user, journal.id, {
      content: firstContent,
      expectedUpdatedAt: journal.updatedAt,
    });

    const staleSave = await patchJournal(user, journal.id, {
      content: input().content,
      tagNames: ["탭 2 태그"],
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(staleSave.status).toBe(409);

    // 새로고침하면 마지막으로 저장된 내용을 받는다.
    const reloaded = (await getJournal(user, journal.id)).body;
    expect(reloaded.content).toEqual(firstContent);
    expect(reloaded.tags).toMatchObject([{ name: "A" }]);
    expect(await db.tag.count({ where: { userId: user.id } })).toBe(1);
  });

  it("같은 시점에서 동시에 저장하면 하나만 성공하고 나머지는 409다", async () => {
    const user = await createTestUser();
    const journal = await created(user);

    const results = await Promise.all(
      ["탭 1", "탭 2", "탭 3"].map((title) =>
        patchJournal(user, journal.id, {
          title,
          expectedUpdatedAt: journal.updatedAt,
        }),
      ),
    );
    const statuses = results.map((res) => res.status).sort();
    expect(statuses).toEqual([200, 409, 409]);

    const winner = results.find((res) => res.status === 200)!;
    expect((await getJournal(user, journal.id)).body.title).toBe(
      winner.body.title,
    );
  });

  it("다른 사용자의 기록은 404이고 고쳐지지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobJournal = await created(bob);
    const res = await patchJournal(alice, bobJournal.id, {
      title: "가로채기",
      expectedUpdatedAt: bobJournal.updatedAt,
    });
    expect(res.status).toBe(404);
    expect((await getJournal(bob, bobJournal.id)).body.title).toBe(
      bobJournal.title,
    );
  });

  it("다른 사용자의 기록이면 본문 값이 틀려도 404가 먼저다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobJournal = await created(bob);
    const res = await patchJournal(alice, bobJournal.id, {
      categoryId: MISSING_ID,
      expectedUpdatedAt: bobJournal.updatedAt,
    });
    expect(res.status).toBe(404);
  });

  it("다른 사용자의 분야로 바꾸면 422", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const journal = await created(alice);
    const bobCategory = await createCategory(bob);
    const res = await patchJournal(alice, journal.id, {
      categoryId: bobCategory.id,
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(422);
    expect(res.body.error?.fields).toHaveProperty("categoryId");
  });

  it("expectedUpdatedAt이 없으면 422", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    const res = await patchJournal(user, journal.id, { title: "x" });
    expect(res.status).toBe(422);
    expect(res.body.error?.fields).toHaveProperty("expectedUpdatedAt");
  });
});

describe("DELETE /api/journals/:id", () => {
  it("휴지통으로 옮긴다. 목록·상세에서 빠지고 태그 연결·복습 일정·복습 이력은 그대로 남는다", async () => {
    const user = await createTestUser();
    const journal = await created(user, {
      tagNames: ["JS"],
      review: { nextReviewDate: "2026-12-14" },
    });
    await db.reviewSession.create({
      data: {
        journalId: journal.id,
        userId: user.id,
        reviewedAt: new Date(),
        understandingLevel: 4,
      },
    });

    const res = await deleteJournal(user, journal.id);
    expect(res.status).toBe(204);
    expect(res.body).toBeNull();
    expect((await getJournal(user, journal.id)).status).toBe(404);
    expect((await listJournals(user)).body.total).toBe(0);
    // 행은 deleted_at만 채워진 채 남는다(영구 삭제는 휴지통 API·크론: trash.test.ts).
    const row = await db.journal.findUniqueOrThrow({
      where: { id: journal.id },
    });
    expect(row.deletedAt).toBeInstanceOf(Date);
    expect(await db.journalTag.count()).toBe(1);
    expect(await db.reviewSchedule.count()).toBe(1);
    expect(await db.reviewSession.count()).toBe(1);
    expect(await db.tag.count()).toBe(1);
  });

  it("이미 휴지통에 있는 기록을 다시 지우면 404", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    expect((await deleteJournal(user, journal.id)).status).toBe(204);
    expect((await deleteJournal(user, journal.id)).status).toBe(404);
  });

  it("없는 기록·UUID가 아닌 id는 404", async () => {
    const user = await createTestUser();
    expect((await deleteJournal(user, MISSING_ID)).status).toBe(404);
    expect((await deleteJournal(user, "abc")).status).toBe(404);
  });

  it("휴지통 기록은 PATCH도 404", async () => {
    const user = await createTestUser();
    const journal = await created(user);
    await deleteJournal(user, journal.id);
    const res = await patchJournal(user, journal.id, {
      title: "x",
      expectedUpdatedAt: journal.updatedAt,
    });
    expect(res.status).toBe(404);
  });

  it("다른 사용자의 기록은 404이고 지워지지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobJournal = await created(bob);
    expect((await deleteJournal(alice, bobJournal.id)).status).toBe(404);
    expect((await getJournal(bob, bobJournal.id)).status).toBe(200);
    expect(
      (await db.journal.findUniqueOrThrow({ where: { id: bobJournal.id } }))
        .deletedAt,
    ).toBeNull();
  });
});

describe("journal-repository 소유권", () => {
  it("replaceJournalTags는 다른 사용자의 기록 연결을 건드리지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const bobJournal = await created(bob, { tagNames: ["B"] });
    const aliceTagIds = await findOrCreateTagIds(alice.id, ["A"], db);

    const replaced = await replaceJournalTags(
      alice.id,
      bobJournal.id,
      aliceTagIds,
      db,
    );

    expect(replaced).toBe(false);
    expect(
      (await getJournal(bob, bobJournal.id)).body.tags.map((tag) => tag.name),
    ).toEqual(["B"]);
  });
});

describe("DB 제약", () => {
  it("분야를 지우면 기록은 미분류가 된다", async () => {
    const user = await createTestUser();
    const category = await createCategory(user);
    const journal = await created(user, { categoryId: category.id });
    await db.category.delete({ where: { id: category.id } });
    expect((await getJournal(user, journal.id)).body.category).toBeNull();
  });

  it("분야 이름은 사용자별로 대소문자·앞뒤 공백을 무시하고 중복될 수 없다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    await createCategory(alice, "JavaScript");
    await expect(createCategory(alice, " javascript ")).rejects.toThrow();
    await expect(createCategory(bob, "JavaScript")).resolves.toBeDefined();
  });

  it("학습 시간·이해도·분야 색 범위를 DB에서도 막는다", async () => {
    const user = await createTestUser();
    const base = { userId: user.id, studyDate: new Date(), content: {} };
    await expect(
      db.journal.create({ data: { ...base, durationMinutes: -1 } }),
    ).rejects.toThrow();
    await expect(
      db.journal.create({ data: { ...base, understandingLevel: 6 } }),
    ).rejects.toThrow();
    await expect(
      db.category.create({
        data: { userId: user.id, name: "x", color: "#ff0000" },
      }),
    ).rejects.toThrow();
  });

  it("사용자를 지우면 기록·분야·태그가 모두 지워진다", async () => {
    const user = await createTestUser();
    const category = await createCategory(user);
    await created(user, { categoryId: category.id, tagNames: ["A"] });
    await db.user.delete({ where: { id: user.id } });
    expect(await db.journal.count()).toBe(0);
    expect(await db.category.count()).toBe(0);
    expect(await db.tag.count()).toBe(0);
  });

  it("사용자를 지우면 복습 일정·이력과 세션·계정도 지워진다", async () => {
    const user = await createTestUser();
    const journal = await created(user, {
      review: { nextReviewDate: "2026-12-14" },
    });
    await db.reviewSession.create({
      data: {
        journalId: journal.id,
        userId: user.id,
        reviewedAt: new Date(),
        understandingLevel: 4,
      },
    });
    expect(await db.session.count()).toBeGreaterThan(0);
    expect(await db.account.count()).toBeGreaterThan(0);

    await db.user.delete({ where: { id: user.id } });
    expect(await db.reviewSchedule.count()).toBe(0);
    expect(await db.reviewSession.count()).toBe(0);
    expect(await db.session.count()).toBe(0);
    expect(await db.account.count()).toBe(0);
  });

  it("태그를 지우면 기록과의 연결만 지워지고 기록은 남는다", async () => {
    const user = await createTestUser();
    const journal = await created(user, { tagNames: ["JS", "React"] });
    await db.tag.deleteMany({ where: { userId: user.id, name: "JS" } });

    const res = await getJournal(user, journal.id);
    expect(res.status).toBe(200);
    expect(res.body.tags.map((tag) => tag.name)).toEqual(["React"]);
  });

  it("태그 이름은 사용자별로 대소문자·앞뒤 공백을 무시하고 중복될 수 없다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    await db.tag.create({ data: { userId: alice.id, name: "React" } });
    await expect(
      db.tag.create({ data: { userId: alice.id, name: " react " } }),
    ).rejects.toThrow();
    await expect(
      db.tag.create({ data: { userId: bob.id, name: "React" } }),
    ).resolves.toBeDefined();
  });
});
