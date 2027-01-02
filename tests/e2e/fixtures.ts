import { randomInt, randomUUID } from "node:crypto";

import {
  test as base,
  expect,
  type APIRequestContext,
  type PlaywrightWorkerArgs,
} from "@playwright/test";

import { APP_TIMEZONE, todayInTimeZone, type ISODate } from "@/lib/dates";
import type { JournalInput } from "@/lib/validations/journal";
import type { JournalDetail } from "@/server/services/journal-view";

export { expect };

export const PASSWORD = "password123";

/** 이메일 계정 하나와 그 세션 쿠키를 가진 API 클라이언트 */
export type Account = {
  name: string;
  email: string;
  api: APIRequestContext;
};

/**
 * HTTP로 가입한다. 가입은 IP당 rate limit이 있어 요청마다 다른 IP를 보낸다
 * (Better Auth는 x-forwarded-for로 IP를 읽는다).
 */
export async function signUpAccount(
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string,
  name = "모아",
): Promise<Account> {
  const api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: {
      origin: baseURL,
      "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    },
  });
  const email = `e2e-${randomUUID()}@example.com`;
  const res = await api.post("/api/auth/sign-up/email", {
    data: { name, email, password: PASSWORD },
  });
  expect(res.status(), "가입").toBe(200);
  return { name, email, api };
}

export function today(): ISODate {
  return todayInTimeZone(APP_TIMEZONE);
}

export async function createJournal(
  account: Account,
  overrides: Partial<JournalInput> = {},
): Promise<JournalDetail> {
  const input: JournalInput = {
    title: "E2E 기록",
    studyDate: today(),
    durationMinutes: 30,
    categoryId: null,
    tagNames: [],
    understandingLevel: 3,
    content: { type: "doc", version: 1, blocks: [] },
    review: null,
    ...overrides,
  };
  const res = await account.api.post("/api/journals", { data: input });
  expect(res.status(), "기록 만들기").toBe(201);
  return ((await res.json()) as { journal: JournalDetail }).journal;
}

/** `user`: 가입한 계정. 브라우저(`page`)도 그 계정으로 로그인돼 있다. */
export const test = base.extend<{ user: Account }>({
  user: async ({ playwright, baseURL, context }, provide) => {
    const account = await signUpAccount(playwright, baseURL!);
    await context.addCookies((await account.api.storageState()).cookies);
    await provide(account);
    await account.api.dispose();
  },
});
