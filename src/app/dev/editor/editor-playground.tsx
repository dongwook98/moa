"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import type { JournalEditorBlock } from "@/features/journal/editor/editor-schema";

const JournalEditor = dynamic(
  () =>
    import("@/features/journal/editor/journal-editor").then(
      (mod) => mod.JournalEditor,
    ),
  { ssr: false },
);

export function EditorPlayground() {
  const [blocks, setBlocks] = useState<JournalEditorBlock[]>([]);
  const [reopened, setReopened] = useState<{
    key: number;
    blocks: JournalEditorBlock[];
  } | null>(null);

  return (
    <main className="mx-auto w-full max-w-[680px] px-4 py-8">
      <h1 className="mb-4 text-xl font-semibold">에디터 플레이그라운드</h1>
      <div className="rounded-xl bg-paper py-4">
        <JournalEditor
          key={reopened?.key ?? 0}
          initialContent={reopened?.blocks}
          onChange={(editor) => setBlocks(editor.document)}
        />
      </div>
      <button
        type="button"
        className="mt-4 rounded-lg border px-3 py-1 text-sm"
        onClick={() =>
          setReopened((prev) => ({ key: (prev?.key ?? 0) + 1, blocks }))
        }
      >
        다시 열기
      </button>
      <pre
        data-testid="document-json"
        className="mt-4 overflow-x-auto rounded-lg bg-surface-soft p-3 text-xs"
      >
        {JSON.stringify(blocks, null, 2)}
      </pre>
    </main>
  );
}
