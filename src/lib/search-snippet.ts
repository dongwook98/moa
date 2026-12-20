/** 목록 카드 미리보기 한쪽 길이(글자 수). */
const SNIPPET_CONTEXT = 40;

/** 본문에서 검색어와 처음 일치하는 곳 앞뒤 약 40자. 일치하지 않거나 검색어가 비면 null. */
export function makeSnippet(text: string, q: string): string | null {
  if (q === "") return null;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return null;
  const start = Math.max(0, index - SNIPPET_CONTEXT);
  const end = Math.min(text.length, index + q.length + SNIPPET_CONTEXT);
  const body = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${body}${end < text.length ? "…" : ""}`;
}

export type QuerySegment = { text: string; match: boolean };

/** 텍스트를 검색어 일치 부분과 나머지로 나눈다(대소문자 무시). 강조 표시용. */
export function splitByQuery(text: string, q: string): QuerySegment[] {
  if (q === "") return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const segments: QuerySegment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const found = lowerText.indexOf(lowerQ, cursor);
    if (found === -1) break;
    if (found > cursor) {
      segments.push({ text: text.slice(cursor, found), match: false });
    }
    segments.push({ text: text.slice(found, found + q.length), match: true });
    cursor = found + q.length;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), match: false });
  }
  return segments;
}
