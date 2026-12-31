"use client";

import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { FieldError } from "@/components/form/form-parts";
import { Label } from "@/components/ui/label";
import { TagCombobox } from "@/features/tag/tag-combobox";

const MAX_TAGS = 10;

function hasTag(tags: string[], name: string) {
  const key = name.trim().toLowerCase();
  return tags.some((tag) => tag.trim().toLowerCase() === key);
}

/** 아직 확정하지 않은 입력도 태그로 친 목록 */
function withDraft(tags: string[], draft: string) {
  const name = draft.trim();
  return name && !hasTag(tags, name) ? [...tags, name] : tags;
}

/**
 * 태그 입력. 확정한 태그와 입력 중인 글자는 여기서만 갖고, 부모에는 둘을 합친 목록을 알린다.
 * 그래서 Enter를 누르지 않은 태그도 미저장 변경으로 잡히고 저장에 들어간다.
 */
export function TagField({
  initialTags,
  onChange,
  error,
  onLimitExceeded,
}: {
  initialTags: string[];
  onChange: (tagNames: string[]) => void;
  error?: string;
  onLimitExceeded: (message: string) => void;
}) {
  const id = useId();
  const [tags, setTags] = useState(initialTags);
  const [draft, setDraft] = useState("");

  function change(nextTags: string[], nextDraft: string) {
    setTags(nextTags);
    setDraft(nextDraft);
    onChange(withDraft(nextTags, nextDraft));
  }

  function addTag(input: string) {
    const name = input.trim();
    if (!name) return;
    if (!hasTag(tags, name) && tags.length >= MAX_TAGS) {
      onLimitExceeded(`태그는 ${MAX_TAGS}개까지 달 수 있어요.`);
      return;
    }
    change(withDraft(tags, name), "");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // 한글 조합 중 Enter는 글자 확정이므로 태그를 만들지 않는다.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(draft);
    } else if (event.key === "Backspace" && draft === "" && tags.length) {
      change(tags.slice(0, -1), draft);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>태그</Label>
      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              key={tag}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-soft pr-1 pl-3 text-caption text-text"
            >
              #{tag}
              <button
                type="button"
                aria-label={`${tag} 태그 빼기`}
                onClick={() =>
                  change(
                    tags.filter((t) => t !== tag),
                    draft,
                  )
                }
                className="inline-flex size-5 touch-target items-center justify-center rounded-full text-text-muted hover:bg-paper"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <TagCombobox
        id={id}
        value={draft}
        onValueChange={(value) => change(tags, value)}
        onPick={(tag) => addTag(tag.name)}
        exclude={tags}
        onKeyDown={onKeyDown}
        onBlur={() => addTag(draft)}
        placeholder="입력 후 Enter"
        maxLength={50}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-caption text-text-muted">
        {tags.length}/{MAX_TAGS}
      </p>
      <FieldError message={error} />
    </div>
  );
}
