import { describe, expect, it } from "vitest";

import {
  DELETE as deleteMeRoute,
  GET as getMeRoute,
  PATCH as patchMeRoute,
} from "@/app/api/me/route";
import { db } from "@/lib/db";
import type { Me } from "@/server/services/me-service";

import {
  apiRequest,
  authCall,
  createTestUser,
  readJson,
  routeContext,
  type TestUser,
} from "./helpers";

type ErrorBody = {
  error: { code: string; message: string; fields?: Record<string, string> };
};

const noParams = routeContext({});

async function patchMe(user: TestUser | undefined, body: unknown) {
  return readJson<Me & Partial<ErrorBody>>(
    await patchMeRoute(
      apiRequest("/api/me", { method: "PATCH", user, body }),
      noParams,
    ),
  );
}

async function deleteMe(user: TestUser | undefined, body: unknown) {
  const response = await deleteMeRoute(
    apiRequest("/api/me", { method: "DELETE", user, body }),
    noParams,
  );
  return { response, ...(await readJson<Partial<ErrorBody> | null>(response)) };
}

async function getMe(user: TestUser) {
  return readJson<Me & Partial<ErrorBody>>(
    await getMeRoute(apiRequest("/api/me", { user }), noParams),
  );
}

async function emailOf(user: TestUser) {
  const { email } = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { email: true },
  });
  return email;
}

/** 사용자가 가진 모든 종류의 데이터를 만든다. */
async function seedUserData(user: TestUser) {
  const category = await db.category.create({
    data: { userId: user.id, name: "프론트엔드", color: "sky" },
  });
  const tag = await db.tag.create({ data: { userId: user.id, name: "react" } });
  const journal = await db.journal.create({
    data: {
      userId: user.id,
      categoryId: category.id,
      title: "클로저 정리",
      studyDate: new Date("2026-12-01"),
      content: { type: "doc", version: 1, blocks: [] },
      tags: { create: { tagId: tag.id } },
    },
  });
  await db.reviewSchedule.create({
    data: {
      userId: user.id,
      journalId: journal.id,
      nextReviewDate: new Date("2026-12-20"),
    },
  });
  await db.reviewSession.create({
    data: {
      userId: user.id,
      journalId: journal.id,
      reviewedAt: new Date(),
      understandingLevel: 4,
      memo: "다시 봄",
      nextReviewDate: new Date("2026-12-20"),
    },
  });
  // 비밀번호 재설정 토큰(verifications.value = 사용자 id)
  const reset = await authCall("POST", "/request-password-reset", {
    email: await emailOf(user),
    redirectTo: "/reset-password",
  });
  expect(reset.status).toBe(200);
  expect(await db.verification.count({ where: { value: user.id } })).toBe(1);
}

async function countUserRows(userId: string) {
  const [
    users,
    sessions,
    accounts,
    journals,
    categories,
    tags,
    journalTags,
    schedules,
    reviewSessions,
    verifications,
  ] = await Promise.all([
    db.user.count({ where: { id: userId } }),
    db.session.count({ where: { userId } }),
    db.account.count({ where: { userId } }),
    db.journal.count({ where: { userId } }),
    db.category.count({ where: { userId } }),
    db.tag.count({ where: { userId } }),
    db.journalTag.count({ where: { journal: { userId } } }),
    db.reviewSchedule.count({ where: { userId } }),
    db.reviewSession.count({ where: { userId } }),
    db.verification.count({ where: { value: userId } }),
  ]);
  return {
    users,
    sessions,
    accounts,
    journals,
    categories,
    tags,
    journalTags,
    schedules,
    reviewSessions,
    verifications,
  };
}

describe("PATCH /api/me", () => {
  it("표시 이름을 앞뒤 공백 없이 바꾼다", async () => {
    const user = await createTestUser();

    const res = await patchMe(user, { name: "  새 이름  " });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: user.id, name: "새 이름" });
    expect((await getMe(user)).body.name).toBe("새 이름");
  });

  it("비었거나 30자를 넘으면 422", async () => {
    const user = await createTestUser();

    const empty = await patchMe(user, { name: "   " });
    const long = await patchMe(user, { name: "가".repeat(31) });

    expect(empty.status).toBe(422);
    expect(empty.body.error?.fields?.name).toBeDefined();
    expect(long.status).toBe(422);
    expect(long.body.error?.fields?.name).toBeDefined();
    expect((await getMe(user)).body.name).toBe("모아");
  });

  it("30자는 허용한다", async () => {
    const user = await createTestUser();

    const res = await patchMe(user, { name: "가".repeat(30) });

    expect(res.status).toBe(200);
  });

  it("테스트 계정도 이름을 바꿀 수 있다", async () => {
    const user = await createTestUser();
    await db.user.update({ where: { id: user.id }, data: { isDemo: true } });

    const res = await patchMe(user, { name: "체험" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("체험");
  });

  it("세션이 없으면 401", async () => {
    const res = await patchMe(undefined, { name: "누구" });

    expect(res.status).toBe(401);
  });
});

describe("DELETE /api/me", () => {
  it("이메일이 맞으면 사용자 데이터를 모두 지우고 세션을 끝낸다", async () => {
    const user = await createTestUser();
    const other = await createTestUser();
    await seedUserData(user);
    await seedUserData(other);
    const otherBefore = await countUserRows(other.id);

    const res = await deleteMe(user, { confirmEmail: await emailOf(user) });

    expect(res.status).toBe(204);
    expect(await countUserRows(user.id)).toEqual({
      users: 0,
      sessions: 0,
      accounts: 0,
      journals: 0,
      categories: 0,
      tags: 0,
      journalTags: 0,
      schedules: 0,
      reviewSessions: 0,
      verifications: 0,
    });
    // 세션 쿠키를 지운다.
    expect(
      res.response.headers
        .getSetCookie()
        .some((c) => c.startsWith("better-auth.session_token=;")),
    ).toBe(true);
    // 같은 쿠키로는 더 이상 접근할 수 없다.
    expect((await getMe(user)).status).toBe(401);
    // 다른 사용자 데이터는 그대로다.
    expect(await countUserRows(other.id)).toEqual(otherBefore);
  });

  it("이메일은 앞뒤 공백과 대소문자를 무시하고 비교한다", async () => {
    const user = await createTestUser();
    const email = await emailOf(user);

    const res = await deleteMe(user, {
      confirmEmail: `  ${email.toUpperCase()} `,
    });

    expect(res.status).toBe(204);
    expect(await db.user.count({ where: { id: user.id } })).toBe(0);
  });

  it("이메일이 다르면 422이고 아무것도 지우지 않는다", async () => {
    const user = await createTestUser();
    await seedUserData(user);
    const before = await countUserRows(user.id);

    const res = await deleteMe(user, { confirmEmail: "wrong@example.com" });

    expect(res.status).toBe(422);
    expect(res.body?.error?.code).toBe("VALIDATION_FAILED");
    expect(res.body?.error?.fields?.confirmEmail).toBeDefined();
    expect(await countUserRows(user.id)).toEqual(before);
  });

  it("confirmEmail이 없으면 422", async () => {
    const user = await createTestUser();

    const res = await deleteMe(user, {});

    expect(res.status).toBe(422);
    expect(res.body?.error?.fields?.confirmEmail).toBeDefined();
  });

  it("테스트 계정은 403 DEMO_FORBIDDEN", async () => {
    const user = await createTestUser();
    await db.user.update({ where: { id: user.id }, data: { isDemo: true } });

    const res = await deleteMe(user, { confirmEmail: await emailOf(user) });

    expect(res.status).toBe(403);
    expect(res.body?.error?.code).toBe("DEMO_FORBIDDEN");
    expect(await db.user.count({ where: { id: user.id } })).toBe(1);
  });

  it("세션이 없으면 401", async () => {
    const res = await deleteMe(undefined, { confirmEmail: "a@example.com" });

    expect(res.status).toBe(401);
  });
});
