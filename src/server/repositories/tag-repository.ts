import { db } from "@/lib/db";
import { escapeLike } from "@/lib/db/like";

/** 자동완성 최대 개수(docs/API.md §9) */
export const TAG_SUGGESTION_LIMIT = 10;

/** 내 태그 중 이름이 prefix로 시작하는 것(대소문자 무시). prefix가 비면 이름순 처음 몇 개. */
export function findTagsByPrefix(userId: string, prefix: string) {
  return db.tag.findMany({
    where: {
      userId,
      ...(prefix && {
        name: { startsWith: escapeLike(prefix), mode: "insensitive" },
      }),
    },
    select: { id: true, name: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: TAG_SUGGESTION_LIMIT,
  });
}
