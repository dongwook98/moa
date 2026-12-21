import { createJournal, expect, signUpAccount, test } from "./fixtures";

test("다른 사용자의 기록은 화면 URL과 API 모두 404다", async ({
  page,
  user,
  playwright,
  baseURL,
}) => {
  const other = await signUpAccount(playwright, baseURL!, "다른 사람");
  const otherJournal = await createJournal(other, { title: "남의 기록" });
  const id = otherJournal.id;

  // Suspense 안의 notFound()는 스트리밍 뒤라 HTTP 상태가 200이다. 화면으로 확인한다.
  // 404 화면(SCREENS §11)이 아직 없어 Next 기본 문구도 받는다.
  const notFound = page.getByText(
    /페이지를 찾을 수 없어요|This page could not be found/,
  );
  for (const path of [`/journal/${id}`, `/journal/${id}/edit`]) {
    await page.goto(path);
    await expect(notFound).toBeVisible();
    await expect(page.getByText("남의 기록")).toHaveCount(0);
  }

  const expectNotFound = async (
    response: Awaited<ReturnType<typeof user.api.get>>,
  ) => {
    expect(response.status()).toBe(404);
    expect(await response.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  };
  await expectNotFound(await user.api.get(`/api/journals/${id}`));
  await expectNotFound(
    await user.api.patch(`/api/journals/${id}`, {
      data: { title: "바꿈", expectedUpdatedAt: otherJournal.updatedAt },
    }),
  );
  await expectNotFound(await user.api.delete(`/api/journals/${id}`));
  await expectNotFound(
    await user.api.put(`/api/journals/${id}/review-schedule`, {
      data: { nextReviewDate: otherJournal.studyDate },
    }),
  );

  const list = await user.api.get("/api/journals");
  expect((await list.json()) as { total: number }).toMatchObject({ total: 0 });

  // 주인에게는 그대로 남아 있다.
  const own = await other.api.get(`/api/journals/${id}`);
  expect(own.status()).toBe(200);
  expect(await own.json()).toMatchObject({ title: "남의 기록" });
  await other.api.dispose();
});
