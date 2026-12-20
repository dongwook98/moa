import { findTagsByPrefix } from "@/server/repositories/tag-repository";

import type { TagRef } from "./journal-view";

/** 태그 자동완성. 앞부분 일치(대소문자 무시) 최대 10개(docs/API.md §9). */
export function searchTags(userId: string, q: string): Promise<TagRef[]> {
  return findTagsByPrefix(userId, q.trim());
}
