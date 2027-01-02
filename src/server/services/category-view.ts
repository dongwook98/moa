import type { CategoryRef } from "./journal-view";

/** GET /api/categories 항목(docs/API.md §9) */
export type CategoryListItem = CategoryRef & { journalCount: number };
