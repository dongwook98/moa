import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/**
 * repository 규칙(CLAUDE.md "소유권"): 모든 함수는 userId를 필수 인자로 받고
 * 모든 쿼리 조건에 넣는다.
 */

const categoryRefSelect = {
  id: true,
  name: true,
  color: true,
} satisfies Prisma.CategorySelect;

/** 휴지통에 있는 기록은 기록 수에 세지 않는다. */
function categoryListSelect(userId: string) {
  return {
    ...categoryRefSelect,
    _count: {
      select: { journals: { where: { userId, deletedAt: null } } },
    },
  } satisfies Prisma.CategorySelect;
}

export type CategoryRow = Prisma.CategoryGetPayload<{
  select: typeof categoryRefSelect;
}>;

export function findCategories(userId: string) {
  return db.category.findMany({
    where: { userId },
    select: categoryListSelect(userId),
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}

export function findCategoryRef(userId: string, id: string) {
  return db.category.findFirst({
    where: { id, userId },
    select: categoryRefSelect,
  });
}

export function insertCategory(
  userId: string,
  data: { name: string; color: string },
) {
  return db.category.create({
    data: { userId, ...data },
    select: categoryRefSelect,
  });
}

export async function updateCategoryRow(
  userId: string,
  id: string,
  data: { name?: string; color?: string },
) {
  const { count } = await db.category.updateMany({
    where: { id, userId },
    data,
  });
  return count;
}

export async function deleteCategoryRow(userId: string, id: string) {
  const { count } = await db.category.deleteMany({ where: { id, userId } });
  return count;
}
