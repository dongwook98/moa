/**
 * 미저장 변경을 판단하려고 폼 값을 모은 것. 마지막으로 저장(또는 불러온) 값과 지금 값을 비교한다.
 * 본문은 비교 가능한 문자열 하나로 받는다. 에디터가 바뀌면 이 문자열을 만드는 쪽만 바꾼다.
 */
export type FormSnapshot = {
  title: string;
  studyDate: string;
  durationMinutes: number | null;
  understandingLevel: number | null;
  categoryId: string | null;
  tagNames: string[];
  body: string;
};

/** 태그는 서버처럼 대소문자·앞뒤 공백을 무시하고, 순서는 보지 않는다. */
function tagKey(tagNames: string[]) {
  return tagNames
    .map((name) => name.trim().toLowerCase())
    .sort()
    .join("\n");
}

export function hasUnsavedChanges(
  saved: FormSnapshot,
  current: FormSnapshot,
): boolean {
  return (
    saved.title.trim() !== current.title.trim() ||
    saved.studyDate !== current.studyDate ||
    // 잘못된 입력은 NaN이 되므로 Object.is로 NaN끼리 같다고 본다.
    !Object.is(saved.durationMinutes, current.durationMinutes) ||
    saved.understandingLevel !== current.understandingLevel ||
    saved.categoryId !== current.categoryId ||
    tagKey(saved.tagNames) !== tagKey(current.tagNames) ||
    saved.body !== current.body
  );
}
