/** 목록 페이지 크기는 20으로 고정한다(docs/API.md §1 "페이지네이션"). */
export const PAGE_SIZE = 20;

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export function paginated<T>(
  items: T[],
  page: number,
  total: number,
): Paginated<T> {
  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}
