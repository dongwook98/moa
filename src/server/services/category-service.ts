import { isUniqueViolation } from "@/lib/db/errors";
import type { CategoryColor } from "@/lib/categories";
import type { CategoryInput, CategoryPatch } from "@/lib/validations/category";
import { ApiError } from "@/server/http/errors";
import { assertUuidOr404 } from "@/server/http/ids";
import {
  deleteCategoryRow,
  findCategories,
  findCategoryRef,
  insertCategory,
  updateCategoryRow,
} from "@/server/repositories/category-repository";

import type { CategoryListItem } from "./category-view";
import type { CategoryRef } from "./journal-view";

/** DB 색은 문자열로 저장한다. CHECK 제약이 허용 키만 통과시키므로 좁혀서 돌려준다. */
function toRef(row: { id: string; name: string; color: string }): CategoryRef {
  return { id: row.id, name: row.name, color: row.color as CategoryColor };
}

export async function listCategories(
  userId: string,
): Promise<CategoryListItem[]> {
  const rows = await findCategories(userId);
  return rows.map((row) => ({
    ...toRef(row),
    journalCount: row._count.journals,
  }));
}

/** 같은 이름(대소문자·앞뒤 공백 무시)은 DB 표현식 UNIQUE 인덱스가 막는다. 미리 조회하지 않는다. */
export async function createCategory(
  userId: string,
  input: CategoryInput,
): Promise<CategoryRef> {
  try {
    return toRef(await insertCategory(userId, input));
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError("DUPLICATE_NAME");
    throw error;
  }
}

/** 없는 분야·남의 분야는 404 */
export async function updateCategory(
  userId: string,
  id: string,
  patch: CategoryPatch,
): Promise<CategoryRef> {
  assertUuidOr404(id);
  let count: number;
  try {
    count = await updateCategoryRow(userId, id, patch);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError("DUPLICATE_NAME");
    throw error;
  }
  const row = count === 0 ? null : await findCategoryRef(userId, id);
  if (!row) throw new ApiError("NOT_FOUND");
  return toRef(row);
}

/** 연결된 기록은 DB의 ON DELETE SET NULL로 미분류가 된다. 없는 분야·남의 분야는 404 */
export async function deleteCategory(userId: string, id: string) {
  assertUuidOr404(id);
  if ((await deleteCategoryRow(userId, id)) === 0) {
    throw new ApiError("NOT_FOUND");
  }
}
