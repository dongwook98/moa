"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";

import { FieldError, FormAlert } from "@/components/form/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CategorySelect } from "@/features/category/category-select";
import {
  ReviewDatePicker,
  resolveReviewDate,
  type ReviewChoice,
} from "@/features/review/review-date-picker";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/api/session-expired";
import { APP_TIMEZONE, todayInTimeZone, type ISODate } from "@/lib/dates";
import { isMobileViewport } from "@/lib/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import type { JournalDetail } from "@/server/services/journal-view";

import { DurationField } from "./duration-field";
import {
  documentKey,
  documentToPlainText,
  fromEditorBlocks,
  parseEditorDocument,
  toEditorBlocks,
} from "./editor-document/adapter";
import type { JournalEditor as JournalEditorInstance } from "./editor/editor-schema";
import { defaultReviewPreset, UNDERSTANDING_LABELS } from "./format";
import type { FormSnapshot } from "./form-snapshot";
import { MetaPanel } from "./meta-panel";
import { hasMetaErrors, shouldOpenMetaSheet } from "./meta-summary";
import {
  ConflictDialog,
  LeaveConfirmDialog,
  SaveStatusIndicator,
} from "./save-feedback";
import type { SaveStatus } from "./save-status";
import { TagField } from "./tag-field";
import { useJournalForm } from "./use-journal-form";

// 에디터는 브라우저에서만 그리고, 상세·목록 번들에 BlockNote가 섞이지 않게 따로 불러온다.
const JournalEditor = dynamic(
  () => import("./editor/journal-editor").then((mod) => mod.JournalEditor),
  {
    ssr: false,
    loading: () => <Skeleton aria-busy className="min-h-80" />,
  },
);

// 글줄 높이는 그대로 두고 누르는 영역만 44px로 넓힌다.
const ALERT_ACTION_CLASS =
  "relative inline-block font-semibold underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']";

/**
 * 기록 작성·수정 폼(SCREENS §5). 본문은 BlockNote 에디터(TECH_SPEC §4).
 * 입력값을 갖고 그리기만 한다. 저장·실패·충돌·이탈 경고는 useJournalForm이 맡는다.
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
  const [durationMinutes, setDurationMinutes] = useState(
    journal?.durationMinutes ?? null,
  );
  const [level, setLevel] = useState<number | null>(
    journal?.understanding.initial ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    journal?.category?.id ?? null,
  );
  const [tagNames, setTagNames] = useState(
    journal?.tags.map((tag) => tag.name) ?? [],
  );
  // 사용자가 직접 고르기 전에는 이해도에 따라 기본 프리셋을 따라간다.
  const [reviewChoice, setReviewChoice] = useState<ReviewChoice | null>(null);
  const [customReviewDate, setCustomReviewDate] = useState(today);
  const [metaOpen, setMetaOpen] = useState(false);

  const review = reviewChoice ?? defaultReviewPreset(level);
  const reviewDate = resolveReviewDate(review, customReviewDate, today);

  const snapshot: FormSnapshot = {
    title,
    studyDate,
    durationMinutes,
    understandingLevel: level,
    categoryId,
    tagNames,
    body: documentKey(doc),
  };
  const form = useJournalForm({
    journal,
    snapshot,
    doc,
    reviewDate,
    // 모바일에서 시트에 가려진 필드에 오류가 있으면 시트를 연다.
    onInvalid: (next) => {
      if (isMobileViewport() && shouldOpenMetaSheet(next)) setMetaOpen(true);
    },
  });
  const { errors, guard, conflict } = form;

  function submit(event: FormEvent) {
    event.preventDefault();
    form.save();
  }

  function retry() {
    formRef.current?.requestSubmit();
  }

  const backHref = isEdit ? `/journal/${journal.id}` : "/journal";

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-6"
    >
      <SaveBar
        backHref={backHref}
        backLabel={isEdit ? "기록" : "뒤로"}
        status={form.status}
        pending={form.pending}
        onRetry={retry}
      />

      {form.formError ? <FormAlert>{form.formError}</FormAlert> : null}
      {form.saveError === "failed" || form.saveError === "expired" ? (
        <SaveErrorAlert
          expired={form.saveError === "expired"}
          onRetry={retry}
        />
      ) : null}

      <LeaveConfirmDialog
        open={guard.pendingHref !== null}
        onLeave={guard.confirmLeave}
        onStay={guard.cancelLeave}
      />
      {isEdit ? (
        <ConflictDialog
          open={conflict.open}
          onOpenChange={conflict.setOpen}
          textToCopy={conflict.open && doc ? documentToPlainText(doc) : ""}
          onLoadLatest={conflict.loadLatest}
          loading={conflict.reloading}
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

        <MetaPanel
          studyDate={studyDate}
          categoryId={categoryId}
          currentCategory={journal?.category}
          durationMinutes={durationMinutes}
          understandingLevel={level}
          hasError={hasMetaErrors(errors)}
          open={metaOpen}
          onOpenChange={setMetaOpen}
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

          <DurationField
            value={durationMinutes}
            onChange={setDurationMinutes}
            error={errors.durationMinutes}
          />

          <UnderstandingField
            hint={isEdit ? "작성 당시" : "지금"}
            level={level}
            onChange={setLevel}
          />

          <TagField
            // 화면 폭이 바뀌어 다시 마운트돼도 지금 태그에서 이어 간다.
            initialTags={tagNames}
            onChange={setTagNames}
            error={errors.tagNames}
            onLimitExceeded={(message) =>
              form.addFieldError("tagNames", message)
            }
          />

          {isEdit ? null : (
            <ReviewDatePicker
              legend="복습"
              choice={review}
              onChoiceChange={setReviewChoice}
              customDate={customReviewDate}
              onCustomDateChange={setCustomReviewDate}
              today={today}
              endLabel="안 함"
              endDescription="복습 일정 없이 저장해요"
              error={errors.review}
            />
          )}
        </MetaPanel>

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

function SaveBar({
  backHref,
  backLabel,
  status,
  pending,
  onRetry,
}: {
  backHref: string;
  backLabel: string;
  status: SaveStatus;
  pending: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="sticky top-[var(--demo-banner-height,0px)] z-10 -mx-5 flex items-center justify-between gap-3 bg-canvas/95 px-5 py-3 backdrop-blur">
      <Link
        href={backHref}
        className={buttonVariants({ variant: "ghost", className: "-ml-3" })}
      >
        <ArrowLeft aria-hidden />
        {backLabel}
      </Link>
      <div className="flex items-center gap-3">
        <SaveStatusIndicator status={status} onRetry={onRetry} />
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
  );
}

/** 저장 실패 안내. 로그인 만료(401)면 다시 로그인할 길도 함께 보여 준다(D83). */
function SaveErrorAlert({
  expired,
  onRetry,
}: {
  expired: boolean;
  onRetry: () => void;
}) {
  return (
    <FormAlert>
      {expired ? (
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
      <button type="button" onClick={onRetry} className={ALERT_ACTION_CLASS}>
        다시 시도
      </button>
    </FormAlert>
  );
}

function UnderstandingField({
  hint,
  level,
  onChange,
}: {
  hint: string;
  level: number | null;
  onChange: (level: number | null) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body font-semibold text-text">
        이해도 <span className="font-normal text-text-muted">({hint})</span>
      </legend>
      <div className="grid grid-cols-5 gap-1 rounded-lg bg-surface-soft p-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <label
            key={value}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center rounded-sm touch-target text-body text-text-muted tabular-nums transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
              level === value && "bg-paper font-semibold text-text shadow-card",
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={level === value}
              onChange={() => onChange(value)}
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
            onClick={() => onChange(null)}
            className="text-text-muted underline underline-offset-2"
          >
            지우기
          </button>
        ) : null}
      </div>
    </fieldset>
  );
}
