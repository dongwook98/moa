"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";

import { FormAlert } from "@/components/form/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CategorySelect } from "@/features/category/category-select";
import { TagCombobox } from "@/features/tag/tag-combobox";
import { ApiClientError } from "@/lib/api/client";
import {
  isSessionExpired,
  SESSION_EXPIRED_MESSAGE,
} from "@/lib/api/session-expired";
import { APP_TIMEZONE, todayInTimeZone, type ISODate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  journalInputSchema,
  journalPatchSchema,
  type JournalInput,
  type JournalPatch,
} from "@/lib/validations/journal";
import type { JournalDetail } from "@/server/services/journal-view";

import {
  documentKey,
  documentToPlainText,
  fromEditorBlocks,
  parseEditorDocument,
  toEditorBlocks,
} from "./editor-document/adapter";
import type { JournalEditor as JournalEditorInstance } from "./editor/editor-schema";
import {
  defaultReviewPreset,
  formatDuration,
  formatStudyDate,
  REVIEW_PRESETS,
  reviewPresetDate,
  UNDERSTANDING_LABELS,
  type ReviewPreset,
} from "./format";
import { hasUnsavedChanges, type FormSnapshot } from "./form-snapshot";
import {
  createJournal,
  invalidateAfterJournalChange,
  journalKeys,
  updateJournal,
} from "./queries";
import {
  ConflictDialog,
  LeaveConfirmDialog,
  SaveStatusIndicator,
} from "./save-feedback";
import { deriveSaveStatus, type SaveError } from "./save-status";
import { useUnsavedChangesGuard } from "./use-unsaved-changes-guard";

// 에디터는 브라우저에서만 그리고, 상세·목록 번들에 BlockNote가 섞이지 않게 따로 불러온다.
const JournalEditor = dynamic(
  () => import("./editor/journal-editor").then((mod) => mod.JournalEditor),
  {
    ssr: false,
    loading: () => <Skeleton aria-busy className="min-h-80" />,
  },
);

const QUICK_DURATIONS = [30, 60, 90, 120];
const MAX_TAGS = 10;
// 글줄 높이는 그대로 두고 누르는 영역만 44px로 넓힌다.
const ALERT_ACTION_CLASS =
  "relative inline-block font-semibold underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']";

type ReviewChoice = ReviewPreset | "custom" | "none";
type FieldErrors = Record<string, string>;

/** Zod·API 오류를 최상위 필드 이름별 첫 메시지로 모은다(tagNames.0 → tagNames). */
function toFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "_");
    errors[key] ??= issue.message;
  }
  return errors;
}

function parseDuration(hours: string, minutes: string): number | null {
  if (hours.trim() === "" && minutes.trim() === "") return null;
  // 정수가 아니면 NaN이 되어 Zod 검증에서 걸러진다.
  return Number(hours || 0) * 60 + Number(minutes || 0);
}

/**
 * 기록 작성·수정 폼(SCREENS §5). 본문은 BlockNote 에디터(TECH_SPEC §4).
 * 저장 보호(TECH_SPEC §6.2): 저장 상태 표시, 실패 시 내용 유지·재시도,
 * 미저장 변경 이탈 경고, 409 충돌 다이얼로그.
 */
export function JournalForm({
  journal,
  initialStudyDate,
}: {
  journal?: JournalDetail;
  /** 새 기록의 기본 학습일. 캘린더의 [이 날짜로 새 기록]에서 넘긴다. */
  initialStudyDate?: ISODate;
}) {
  const isEdit = journal !== undefined;
  const router = useRouter();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const editorRef = useRef<JournalEditorInstance>(null);
  const ids = useId();

  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));
  const [title, setTitle] = useState(journal?.title ?? "");
  // 형식이 틀린 본문은 에디터로 열지 않는다. 모르는 블록을 버린 채 저장하면 내용이 사라진다(D54).
  const [initialDoc] = useState(() =>
    journal ? parseEditorDocument(journal.content) : fromEditorBlocks([]),
  );
  // 에디터의 지금 문서. 형식이 틀린 본문이면 null이고 에디터를 열지 않으므로 바뀌지 않는다.
  const [doc, setDoc] = useState(initialDoc);
  const [studyDate, setStudyDate] = useState<ISODate>(
    journal?.studyDate ?? initialStudyDate ?? today,
  );
  const initialMinutes = journal?.durationMinutes ?? null;
  const [hours, setHours] = useState(
    initialMinutes === null ? "" : String(Math.floor(initialMinutes / 60)),
  );
  const [minutes, setMinutes] = useState(
    initialMinutes === null ? "" : String(initialMinutes % 60),
  );
  const [level, setLevel] = useState<number | null>(
    journal?.understanding.initial ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    journal?.category?.id ?? null,
  );
  const [tags, setTags] = useState<string[]>(
    journal?.tags.map((tag) => tag.name) ?? [],
  );
  const [tagDraft, setTagDraft] = useState("");
  // 사용자가 직접 고르기 전에는 이해도에 따라 기본 프리셋을 따라간다.
  const [reviewChoice, setReviewChoice] = useState<ReviewChoice | null>(null);
  const [customReviewDate, setCustomReviewDate] = useState(today);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(
    journal?.updatedAt,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [reloading, startReload] = useTransition();

  const durationMinutes = parseDuration(hours, minutes);
  const review = reviewChoice ?? defaultReviewPreset(level);
  const reviewDate =
    review === "none"
      ? null
      : review === "custom"
        ? customReviewDate
        : reviewPresetDate(review, today);

  const allTags = () => {
    const draft = tagDraft.trim();
    return draft && !hasTag(tags, draft) ? [...tags, draft] : tags;
  };

  const snapshot: FormSnapshot = {
    title,
    studyDate,
    durationMinutes,
    understandingLevel: level,
    categoryId,
    tagNames: allTags(),
    body: documentKey(doc),
  };
  // 처음 그릴 때의 값이 기준이고, 수정 저장에 성공하면 그때 보낸 값으로 바꾼다.
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = hasUnsavedChanges(savedSnapshot, snapshot);
  const guard = useUnsavedChangesGuard(dirty);

  function handleError(error: unknown) {
    setSaved(false);
    if (error instanceof ApiClientError) {
      if (error.code === "VALIDATION_FAILED") {
        setErrors(
          toFieldErrors(
            Object.entries(error.fields).map(([path, message]) => ({
              path: path.split("."),
              message,
            })),
          ),
        );
        setFormError("입력값을 확인해 주세요.");
        return;
      }
      if (error.code === "STALE_WRITE") {
        setSaveError("conflict");
        setConflictOpen(true);
        return;
      }
    }
    setSaveError(isSessionExpired(error) ? "expired" : "failed");
  }

  const createMutation = useMutation({
    mutationFn: createJournal,
    onSuccess: ({ journal: created, isFirstJournal }) => {
      queryClient.setQueryData(journalKeys.detail(created.id), created);
      void invalidateAfterJournalChange(queryClient);
      router.push(`/journal/${created.id}${isFirstJournal ? "?first=1" : ""}`);
    },
    onError: handleError,
  });

  const updateMutation = useMutation({
    mutationFn: (patch: JournalPatch) => updateJournal(journal!.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(journalKeys.detail(updated.id), updated);
      void invalidateAfterJournalChange(queryClient);
      setExpectedUpdatedAt(updated.updatedAt);
      setSaved(true);
    },
    onError: handleError,
  });

  // 새 기록은 상세로 이동할 때까지 버튼을 막아 중복 생성을 막는다.
  const pending =
    createMutation.isPending ||
    createMutation.isSuccess ||
    updateMutation.isPending;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setFormError(null);
    setSaveError(null);
    setSaved(false);
    const submitted = snapshot;
    const tagNames = allTags();
    setTags(tagNames);
    setTagDraft("");

    if (isEdit) {
      const result = journalPatchSchema.safeParse({
        title,
        studyDate,
        durationMinutes,
        understandingLevel: level,
        categoryId,
        tagNames,
        // 본문을 고치지 않았으면 보내지 않아 저장된 문서를 그대로 둔다.
        ...(doc && submitted.body !== savedSnapshot.body
          ? { content: doc }
          : {}),
        expectedUpdatedAt,
      });
      if (!result.success) {
        setErrors(toFieldErrors(result.error.issues));
        return;
      }
      setErrors({});
      updateMutation.mutate(result.data, {
        onSuccess: () => setSavedSnapshot(submitted),
      });
      return;
    }

    const input: JournalInput = {
      title,
      studyDate,
      durationMinutes: durationMinutes as number | null,
      categoryId,
      tagNames,
      understandingLevel: level,
      content: doc ?? fromEditorBlocks([]),
      review: reviewDate ? { nextReviewDate: reviewDate } : null,
    };
    const result = journalInputSchema.safeParse(input);
    if (!result.success) {
      setErrors(toFieldErrors(result.error.issues));
      return;
    }
    setErrors({});
    createMutation.mutate(result.data);
  }

  function addTag(picked?: string) {
    const name = (picked ?? tagDraft).trim();
    if (!name) return;
    if (!hasTag(tags, name)) {
      if (tags.length >= MAX_TAGS) {
        setErrors((prev) => ({
          ...prev,
          tagNames: "태그는 10개까지 달 수 있어요.",
        }));
        return;
      }
      setTags([...tags, name]);
    }
    setTagDraft("");
  }

  function onTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // 한글 조합 중 Enter는 글자 확정이므로 태그를 만들지 않는다.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag();
    } else if (event.key === "Backspace" && tagDraft === "" && tags.length) {
      setTags(tags.slice(0, -1));
    }
  }

  function retry() {
    formRef.current?.requestSubmit();
  }

  /** 서버 컴포넌트가 최신 기록을 다시 읽으면 updatedAt key가 바뀌어 폼을 새로 그린다. */
  function loadLatest() {
    if (!isEdit) return;
    void queryClient.invalidateQueries({
      queryKey: journalKeys.detail(journal.id),
    });
    startReload(() => router.refresh());
  }

  const backHref = isEdit ? `/journal/${journal.id}` : "/journal";
  const status = deriveSaveStatus({
    pending,
    error: saveError,
    dirty,
    savedOnce: saved,
  });

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-6"
    >
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-3 bg-canvas/95 px-5 py-3 backdrop-blur">
        <Link
          href={backHref}
          className={buttonVariants({ variant: "ghost", className: "-ml-3" })}
        >
          <ArrowLeft aria-hidden />
          {isEdit ? "기록" : "뒤로"}
        </Link>
        <div className="flex items-center gap-3">
          <SaveStatusIndicator status={status} onRetry={retry} />
          <Button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="relative min-w-20"
          >
            <span className={pending ? "invisible" : undefined}>저장</span>
            {pending ? (
              <LoaderCircle
                aria-hidden
                className="absolute size-5 animate-spin"
              />
            ) : null}
          </Button>
        </div>
      </div>

      {formError ? <FormAlert>{formError}</FormAlert> : null}
      {saveError === "failed" || saveError === "expired" ? (
        <FormAlert>
          {saveError === "expired" ? (
            <>
              {SESSION_EXPIRED_MESSAGE} 내용은 그대로 있어요 ·{" "}
              {/* 이 탭의 내용을 지키려고 새 탭에서 로그인하고 돌아와 다시 시도하게 한다. */}
              <a
                href="/login"
                target="_blank"
                rel="noopener"
                className={ALERT_ACTION_CLASS}
              >
                다시 로그인
                <span className="sr-only"> (새 탭)</span>
              </a>{" "}
              ·{" "}
            </>
          ) : (
            <>저장하지 못했어요. 내용은 그대로 있어요 · </>
          )}
          <button type="button" onClick={retry} className={ALERT_ACTION_CLASS}>
            다시 시도
          </button>
        </FormAlert>
      ) : null}

      <LeaveConfirmDialog
        open={guard.pendingHref !== null}
        onLeave={guard.confirmLeave}
        onStay={guard.cancelLeave}
      />
      {isEdit ? (
        <ConflictDialog
          open={conflictOpen}
          onOpenChange={setConflictOpen}
          textToCopy={conflictOpen && doc ? documentToPlainText(doc) : ""}
          onLoadLatest={loadLatest}
          loading={reloading}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:grid-rows-[auto_1fr] lg:gap-x-10">
        <div className="flex max-w-narrow flex-col gap-2 lg:col-start-1 lg:row-start-1">
          <Label htmlFor={`${ids}-title`}>제목</Label>
          <Input
            id={`${ids}-title`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                editorRef.current?.focus();
              }
            }}
            placeholder="오늘 배운 것"
            maxLength={200}
            aria-invalid={errors.title ? true : undefined}
            className="h-14 text-section font-semibold"
          />
          <FieldError message={errors.title} />
        </div>

        <Card
          as="aside"
          aria-label="세부 정보"
          className="flex flex-col gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-date`}>학습일</Label>
            <Input
              id={`${ids}-date`}
              type="date"
              value={studyDate}
              onChange={(event) => setStudyDate(event.target.value)}
              aria-invalid={errors.studyDate ? true : undefined}
            />
            <FieldError message={errors.studyDate} />
          </div>

          <CategorySelect
            value={categoryId}
            onChange={setCategoryId}
            current={journal?.category}
            error={errors.categoryId}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-body font-semibold text-text">
              학습 시간
            </legend>
            <div className="flex flex-wrap gap-2">
              {QUICK_DURATIONS.map((value) => (
                <ChoiceChip
                  key={value}
                  selected={durationMinutes === value}
                  onClick={() => {
                    setHours(String(Math.floor(value / 60)));
                    setMinutes(String(value % 60));
                  }}
                >
                  {formatDuration(value)}
                </ChoiceChip>
              ))}
            </div>
            <div className="flex items-center gap-2 text-body text-text">
              <Input
                aria-label="시간"
                inputMode="numeric"
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                aria-invalid={errors.durationMinutes ? true : undefined}
                className="w-16 text-right tabular-nums"
              />
              시간
              <Input
                aria-label="분"
                inputMode="numeric"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                aria-invalid={errors.durationMinutes ? true : undefined}
                className="w-16 text-right tabular-nums"
              />
              분
            </div>
            <FieldError message={errors.durationMinutes} />
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-body font-semibold text-text">
              이해도{" "}
              <span className="font-normal text-text-muted">
                ({isEdit ? "작성 당시" : "지금"})
              </span>
            </legend>
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-surface-soft p-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <label
                  key={value}
                  className={cn(
                    "flex h-10 cursor-pointer items-center justify-center rounded-sm touch-target text-body text-text-muted tabular-nums transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    level === value &&
                      "bg-paper font-semibold text-text shadow-card",
                  )}
                >
                  <input
                    type="radio"
                    name={`${ids}-level`}
                    value={value}
                    checked={level === value}
                    onChange={() => setLevel(value)}
                    className="sr-only"
                    aria-label={`${value} ${UNDERSTANDING_LABELS[value]}`}
                  />
                  {value}
                </label>
              ))}
            </div>
            <div className="flex items-center justify-between text-caption">
              <span className="text-text-muted">
                {level === null ? "선택 안 함" : UNDERSTANDING_LABELS[level]}
              </span>
              {level !== null ? (
                <button
                  type="button"
                  onClick={() => setLevel(null)}
                  className="text-text-muted underline underline-offset-2"
                >
                  지우기
                </button>
              ) : null}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-tags`}>태그</Label>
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
                      onClick={() => setTags(tags.filter((t) => t !== tag))}
                      className="inline-flex size-5 touch-target items-center justify-center rounded-full text-text-muted hover:bg-paper"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <TagCombobox
              id={`${ids}-tags`}
              value={tagDraft}
              onValueChange={setTagDraft}
              onPick={(tag) => addTag(tag.name)}
              exclude={tags}
              onKeyDown={onTagKeyDown}
              onBlur={() => addTag()}
              placeholder="입력 후 Enter"
              maxLength={50}
              aria-invalid={errors.tagNames ? true : undefined}
              aria-describedby={`${ids}-tags-hint`}
            />
            <p id={`${ids}-tags-hint`} className="text-caption text-text-muted">
              {tags.length}/{MAX_TAGS}
            </p>
            <FieldError message={errors.tagNames} />
          </div>

          {isEdit ? null : (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-body font-semibold text-text">
                복습
              </legend>
              <div className="flex flex-wrap gap-2">
                {REVIEW_PRESETS.map((preset) => (
                  <ChoiceChip
                    key={preset.key}
                    selected={review === preset.key}
                    onClick={() => setReviewChoice(preset.key)}
                  >
                    {preset.label}
                  </ChoiceChip>
                ))}
                <ChoiceChip
                  selected={review === "custom"}
                  onClick={() => setReviewChoice("custom")}
                >
                  날짜 선택
                </ChoiceChip>
                <ChoiceChip
                  selected={review === "none"}
                  onClick={() => setReviewChoice("none")}
                >
                  안 함
                </ChoiceChip>
              </div>
              {review === "custom" ? (
                <Input
                  type="date"
                  aria-label="복습 날짜"
                  value={customReviewDate}
                  min={today}
                  onChange={(event) => setCustomReviewDate(event.target.value)}
                  aria-invalid={errors.review ? true : undefined}
                />
              ) : null}
              <p className="text-caption text-text-muted">
                {reviewDate
                  ? `${formatStudyDate(reviewDate)}에 다시 볼게요`
                  : "복습 일정 없이 저장해요"}
              </p>
              <FieldError message={errors.review} />
            </fieldset>
          )}
        </Card>

        <div className="flex max-w-narrow flex-col gap-2 lg:col-start-1 lg:row-start-2">
          <Label id={`${ids}-body`} onClick={() => editorRef.current?.focus()}>
            본문
          </Label>
          {initialDoc ? (
            <div className="min-h-80 rounded-lg bg-paper py-3">
              <JournalEditor
                initialContent={toEditorBlocks(initialDoc)}
                onChange={(editor) => setDoc(fromEditorBlocks(editor.document))}
                labelledBy={`${ids}-body`}
                editorRef={editorRef}
              />
            </div>
          ) : (
            <p className="rounded-lg bg-paper px-4 py-3 text-text-muted">
              본문 형식이 올바르지 않아 여기서 고칠 수 없어요. 다른 항목은
              저장할 수 있어요.
            </p>
          )}
          <FieldError message={errors.content} />
        </div>
      </div>
    </form>
  );
}

function hasTag(tags: string[], name: string) {
  const key = name.trim().toLowerCase();
  return tags.some((tag) => tag.trim().toLowerCase() === key);
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-caption text-danger">{message}</p>;
}

function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center rounded-full px-3 text-caption touch-target transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "bg-selected font-semibold text-text"
          : "bg-surface-soft text-text-muted hover:text-text",
      )}
    >
      {children}
    </button>
  );
}
