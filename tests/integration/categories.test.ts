import { describe, expect, it } from "vitest";

import {
  DELETE as deleteCategoryRoute,
  PATCH as patchCategoryRoute,
} from "@/app/api/categories/[id]/route";
import {
  GET as listCategoriesRoute,
  POST as createCategoryRoute,
} from "@/app/api/categories/route";
import { GET as searchTagsRoute } from "@/app/api/tags/route";
import { db } from "@/lib/db";
import type { CategoryListItem } from "@/server/services/category-view";
import type { CategoryRef, TagRef } from "@/server/services/journal-view";

import { insertJournal } from "./factories";
import {
  apiRequest,
  createTestUser,
  readJson,
  routeContext,
  type ErrorBody,
  type TestUser,
} from "./helpers";

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

async function listCategories(user?: TestUser) {
  return readJson<CategoryListItem[] & ErrorBody>(
    await listCategoriesRoute(
      apiRequest("/api/categories", { user }),
      routeContext({}),
    ),
  );
}

async function createCategory(user: TestUser | undefined, body: unknown) {
  return readJson<CategoryRef & ErrorBody>(
    await createCategoryRoute(
      apiRequest("/api/categories", { method: "POST", user, body }),
      routeContext({}),
    ),
  );
}

async function patchCategory(
  user: TestUser | undefined,
  id: string,
  body: unknown,
) {
  return readJson<CategoryRef & ErrorBody>(
    await patchCategoryRoute(
      apiRequest(`/api/categories/${id}`, { method: "PATCH", user, body }),
      routeContext({ id }),
    ),
  );
}

async function deleteCategory(user: TestUser | undefined, id: string) {
  return readJson<ErrorBody | null>(
    await deleteCategoryRoute(
      apiRequest(`/api/categories/${id}`, { method: "DELETE", user }),
      routeContext({ id }),
    ),
  );
}

async function searchTags(user: TestUser | undefined, q?: string) {
  const query = q === undefined ? "" : `?q=${encodeURIComponent(q)}`;
  return readJson<TagRef[] & ErrorBody>(
    await searchTagsRoute(
      apiRequest(`/api/tags${query}`, { user }),
      routeContext({}),
    ),
  );
}

describe("POST /api/categories", () => {
  it("이름 앞뒤 공백을 지우고 201로 만든다", async () => {
    const user = await createTestUser();
    const res = await createCategory(user, { name: "  React  ", color: "sky" });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: "React",
      color: "sky",
    });
    const row = await db.category.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(row).toMatchObject({ userId: user.id, name: "React" });
  });

  it("대소문자·앞뒤 공백만 다른 이름은 409 DUPLICATE_NAME", async () => {
    const user = await createTestUser();
    await createCategory(user, { name: "React", color: "sky" });
    const res = await createCategory(user, { name: " react ", color: "rose" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_NAME");
    expect(await db.category.count({ where: { userId: user.id } })).toBe(1);
  });

  it("다른 사용자와는 같은 이름을 쓸 수 있다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    await createCategory(alice, { name: "React", color: "sky" });
    expect(
      (await createCategory(bob, { name: "React", color: "sky" })).status,
    ).toBe(201);
  });

  it("이름이 비었거나 50자를 넘거나 색이 토큰이 아니면 422", async () => {
    const user = await createTestUser();
    const empty = await createCategory(user, { name: "   ", color: "sky" });
    expect(empty.status).toBe(422);
    expect(empty.body.error.fields?.name).toBeDefined();
    expect(
      (await createCategory(user, { name: "a".repeat(51), color: "sky" }))
        .status,
    ).toBe(422);
    const badColor = await createCategory(user, {
      name: "x",
      color: "#ff0000",
    });
    expect(badColor.status).toBe(422);
    expect(badColor.body.error.fields?.color).toBeDefined();
  });

  it("세션이 없으면 401", async () => {
    expect((await createCategory(undefined, {})).status).toBe(401);
  });
});

describe("GET /api/categories", () => {
  it("이름순으로 돌려주고 기록 수는 휴지통 기록을 뺀다", async () => {
    const user = await createTestUser();
    const b = await createCategory(user, { name: "B", color: "sky" });
    const a = await createCategory(user, { name: "A", color: "sage" });
    await insertJournal(user, {
      studyDate: "2026-12-01",
      categoryId: a.body.id,
    });
    await insertJournal(user, {
      studyDate: "2026-12-02",
      categoryId: a.body.id,
    });
    const trashed = await insertJournal(user, {
      studyDate: "2026-12-03",
      categoryId: a.body.id,
    });
    await db.journal.update({
      where: { id: trashed.id },
      data: { deletedAt: new Date() },
    });

    const res = await listCategories(user);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: a.body.id, name: "A", color: "sage", journalCount: 2 },
      { id: b.body.id, name: "B", color: "sky", journalCount: 0 },
    ]);
  });

  it("남의 분야는 보이지 않고, 남의 기록은 세지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const mine = await createCategory(alice, { name: "A", color: "sage" });
    await createCategory(bob, { name: "B", color: "sky" });
    await insertJournal(bob, { studyDate: "2026-12-01" });
    const res = await listCategories(alice);
    expect(res.body).toEqual([
      { id: mine.body.id, name: "A", color: "sage", journalCount: 0 },
    ]);
  });

  it("세션이 없으면 401", async () => {
    expect((await listCategories()).status).toBe(401);
  });
});

describe("PATCH /api/categories/:id", () => {
  it("이름과 색을 바꾼다", async () => {
    const user = await createTestUser();
    const { body } = await createCategory(user, { name: "A", color: "sage" });
    const res = await patchCategory(user, body.id, {
      name: " B ",
      color: "rose",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: body.id, name: "B", color: "rose" });
    const onlyColor = await patchCategory(user, body.id, { color: "teal" });
    expect(onlyColor.body).toEqual({ id: body.id, name: "B", color: "teal" });
  });

  it("자기 이름 그대로(대소문자만 변경)는 허용하고, 다른 분야와 겹치면 409", async () => {
    const user = await createTestUser();
    const a = await createCategory(user, { name: "React", color: "sage" });
    await createCategory(user, { name: "Vue", color: "sky" });
    expect(
      (await patchCategory(user, a.body.id, { name: "REACT" })).status,
    ).toBe(200);
    const res = await patchCategory(user, a.body.id, { name: " vue" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_NAME");
  });

  it("타인·없는 분야와 UUID가 아닌 id는 404", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const { body } = await createCategory(alice, { name: "A", color: "sage" });
    expect((await patchCategory(bob, body.id, { name: "X" })).status).toBe(404);
    expect((await patchCategory(alice, MISSING_ID, { name: "X" })).status).toBe(
      404,
    );
    expect((await patchCategory(alice, "nope", { name: "X" })).status).toBe(
      404,
    );
    expect(
      (await db.category.findUniqueOrThrow({ where: { id: body.id } })).name,
    ).toBe("A");
  });

  it("바꿀 값이 없거나 잘못되면 422, 세션이 없으면 401", async () => {
    const user = await createTestUser();
    const { body } = await createCategory(user, { name: "A", color: "sage" });
    expect((await patchCategory(user, body.id, {})).status).toBe(422);
    expect((await patchCategory(user, body.id, { color: "red" })).status).toBe(
      422,
    );
    expect(
      (await patchCategory(undefined, body.id, { name: "X" })).status,
    ).toBe(401);
  });
});

describe("DELETE /api/categories/:id", () => {
  it("지우면 204이고 연결된 기록은 미분류가 된다", async () => {
    const user = await createTestUser();
    const { body } = await createCategory(user, { name: "A", color: "sage" });
    const journal = await insertJournal(user, {
      studyDate: "2026-12-01",
      categoryId: body.id,
    });
    const res = await deleteCategory(user, body.id);
    expect(res.status).toBe(204);
    expect(await db.category.count()).toBe(0);
    expect(
      (await db.journal.findUniqueOrThrow({ where: { id: journal.id } }))
        .categoryId,
    ).toBeNull();
  });

  it("타인·없는 분야와 UUID가 아닌 id는 404이고 남의 분야는 그대로다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    const { body } = await createCategory(alice, { name: "A", color: "sage" });
    expect((await deleteCategory(bob, body.id)).status).toBe(404);
    expect((await deleteCategory(alice, MISSING_ID)).status).toBe(404);
    expect((await deleteCategory(alice, "nope")).status).toBe(404);
    expect(await db.category.count({ where: { userId: alice.id } })).toBe(1);
  });

  it("세션이 없으면 401", async () => {
    expect((await deleteCategory(undefined, MISSING_ID)).status).toBe(401);
  });
});

describe("GET /api/tags", () => {
  async function seedTags(user: TestUser, names: string[]) {
    await db.tag.createMany({
      data: names.map((name) => ({ userId: user.id, name })),
    });
  }

  it("앞부분이 같은 태그를 대소문자 무시하고 이름순으로 돌려준다", async () => {
    const user = await createTestUser();
    await seedTags(user, ["React", "redux", "Vue", "prereact"]);
    const res = await searchTags(user, "RE");
    expect(res.status).toBe(200);
    expect(res.body.map((tag) => tag.name)).toEqual(["React", "redux"]);
    expect(res.body[0]).toEqual({ id: expect.any(String), name: "React" });
  });

  it("최대 10개만 돌려준다", async () => {
    const user = await createTestUser();
    await seedTags(
      user,
      Array.from({ length: 12 }, (_, i) => `tag${String(i).padStart(2, "0")}`),
    );
    const res = await searchTags(user, "tag");
    expect(res.body).toHaveLength(10);
    expect(res.body[0]?.name).toBe("tag00");
  });

  it("q가 없거나 비면 이름순 처음 10개를 돌려준다", async () => {
    const user = await createTestUser();
    await seedTags(user, ["b", "a"]);
    expect((await searchTags(user)).body.map((t) => t.name)).toEqual([
      "a",
      "b",
    ]);
    expect((await searchTags(user, "  ")).body).toHaveLength(2);
  });

  it("다른 사용자의 태그는 나오지 않는다", async () => {
    const [alice, bob] = [await createTestUser(), await createTestUser()];
    await seedTags(bob, ["react"]);
    await seedTags(alice, ["rust"]);
    expect((await searchTags(alice, "r")).body.map((t) => t.name)).toEqual([
      "rust",
    ]);
  });

  it("% · _ · \\는 글자 그대로 찾는다", async () => {
    const user = await createTestUser();
    await seedTags(user, ["100%", "a_b", "axb", "c\\d", "cxd"]);
    expect((await searchTags(user, "%")).body).toEqual([]);
    expect((await searchTags(user, "100%")).body.map((t) => t.name)).toEqual([
      "100%",
    ]);
    expect((await searchTags(user, "a_")).body.map((t) => t.name)).toEqual([
      "a_b",
    ]);
    expect((await searchTags(user, "c\\")).body.map((t) => t.name)).toEqual([
      "c\\d",
    ]);
  });

  it("q가 50자를 넘으면 400, 세션이 없으면 401", async () => {
    const user = await createTestUser();
    expect((await searchTags(user, "a".repeat(51))).status).toBe(400);
    expect((await searchTags(undefined, "a")).status).toBe(401);
  });
});
