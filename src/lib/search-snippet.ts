/**
 * 목록 카드 미리보기에서 일치 부분 앞·뒤 글자 수. 카드는 2줄까지 보여 주므로 앞을 짧게 둬서
 * 좁은 모바일 화면에서도 강조된 검색어가 잘리지 않게 한다.
 */
const SNIPPET_BEFORE = 20;
const SNIPPET_AFTER = 60;

/** 본문에서 검색어와 처음 일치하는 곳 앞 20자·뒤 60자. 일치하지 않거나 검색어가 비면 null. */
export function makeSnippet(text: string, q: string): string | null {
  if (q === "") return null;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index === -1) return null;
  const start = wordStart(text, Math.max(0, index - SNIPPET_BEFORE), index);
  const end = Math.min(text.length, index + q.length + SNIPPET_AFTER);
  const body = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${body}${end < text.length ? "…" : ""}`;
}

/** 앞 문맥이 단어 중간에서 시작하면 그 단어를 건너뛰어 다음 공백 뒤부터 보여 준다. 검색어는 넘지 않는다. */
function wordStart(text: string, start: number, index: number) {
  if (start === 0 || /\s/.test(text[start - 1] ?? "")) return start;
  const gap = text.slice(start, index).search(/\s/);
  return gap === -1 ? start : start + gap + 1;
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
