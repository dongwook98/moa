import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * src/**\/*.tsx의 className이 DESIGN §3·§4·§8의 토큰만 쓰는지 본다.
 * 글자 크기·줄 간격·라운드·페이지 폭·간격·색을 값으로 직접 쓰면 실패한다.
 * 고를 수 있는 값은 globals.css @theme와 docs/DESIGN.md에 있다.
 */

type Rule = {
  name: string;
  pattern: RegExp;
  /** pattern에 걸렸어도 통과시킬 값 */
  allow?: (token: string) => boolean;
  hint: string;
};

// 클래스 앞의 변형(sm:, hover:, [&_svg]: …)은 경계에 포함하지 않는다.
const B = String.raw`(?<![\w-])`;
const SPACING = String.raw`-?(?:p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|border-spacing(?:-[xy])?)`;

export const RULES: Rule[] = [
  {
    name: "글자 크기 직접 입력",
    pattern: new RegExp(String.raw`${B}text-\[[\d.]+(?:px|rem|em)\]`, "g"),
    hint: "text-hero·title·section·card-title·body·caption·micro·editor",
  },
  {
    name: "표에 없는 Tailwind 글자 크기",
    pattern: new RegExp(
      String.raw`${B}text-(?:xs|sm|base|lg|xl|[2-9]xl)\b`,
      "g",
    ),
    hint: "글자 토큰(text-body 등)",
  },
  {
    name: "줄 간격 직접 입력",
    pattern: new RegExp(
      String.raw`${B}leading-(?:\[[^\]]*\]|tight|snug|normal|relaxed|loose|\d+)(?![\w-])`,
      "g",
    ),
    hint: "글자 토큰에 줄 간격이 들어 있다. 한 줄로 붙일 때만 leading-none",
  },
  {
    name: "표에 없는 라운드",
    pattern: new RegExp(
      String.raw`${B}rounded(?:-[\w.-]*(?:\[[^\]]*\])?)?`,
      "g",
    ),
    allow: (token) =>
      /^rounded(?:-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?-(?:xs|sm|lg|xl|2xl|full|none)$/.test(
        token,
      ),
    hint: "rounded-xs(4)·sm(10)·lg(14)·xl(20)·2xl(24)·full",
  },
  {
    name: "페이지 폭 직접 입력",
    pattern: new RegExp(
      String.raw`${B}max-w-(?:[2-7]xl|\[\d+(?:px|rem)\])(?![\w-])`,
      "g",
    ),
    hint: "<PageContainer width> 또는 max-w-narrow·default·wide",
  },
  {
    name: "4px 단위 밖 간격",
    pattern: new RegExp(
      String.raw`${B}${SPACING}-(?:\d+\.\d+|\[(?![^\]]*env\()[^\]]*\])(?![\w-])`,
      "g",
    ),
    hint: "정수 간격(4px 배수). safe-area의 env()만 직접 입력 허용",
  },
  {
    name: "색 값 직접 입력",
    pattern: new RegExp(
      String.raw`${B}#[0-9a-fA-F]{3,8}(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab)\(|${B}(?:bg|text|border|ring|fill|stroke|outline|shadow|decoration|from|via|to|divide|accent|caret)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?![\w-])`,
      "g",
    ),
    hint: "globals.css 색 토큰(bg-paper, text-text-muted …)",
  },
  {
    name: "cn을 패키지에서 직접 가져옴",
    pattern: /from "cn"/g,
    hint: "@/lib/utils의 cn (글자 토큰을 아는 설정)",
  },
];

/**
 * 규칙 예외. 파일과 클래스를 정확히 적고 이유를 남긴다.
 * 아이콘과 글자 사이처럼 4px 단위로는 어색한 간격만 둔다.
 */
const ALLOW: { file: string; token: string; reason: string }[] = [
  {
    file: "src/components/ui/button.tsx",
    token: "gap-1.5",
    reason: "아이콘과 글자 사이",
  },
  {
    file: "src/components/ui/dropdown-menu.tsx",
    token: "gap-1.5",
    reason: "메뉴 항목의 아이콘과 글자 사이",
  },
  {
    file: "src/components/app-shell/app-shell.tsx",
    token: "gap-1.5",
    reason: "새 기록 버튼의 아이콘과 글자 사이",
  },
  {
    file: "src/features/journal/document-view.tsx",
    token: "text-[0.9em]",
    reason: "인라인 코드는 둘러싼 글자 크기에 비례해야 한다",
  },
  {
    file: "src/features/calendar/month-calendar.tsx",
    token: "border-spacing-0.5",
    reason: "모바일에서 7칸이 390px 안에 들어가도록 칸 사이를 2px로 둔다",
  },
];

export type Violation = { at: string; token: string; rule: string };

export function findViolations(file: string, source: string): Violation[] {
  const found: Violation[] = [];
  source.split("\n").forEach((line, i) => {
    for (const rule of RULES) {
      for (const [token] of line.matchAll(rule.pattern)) {
        const allowed =
          rule.allow?.(token) ||
          ALLOW.some((a) => a.file === file && a.token === token);
        if (!allowed) {
          found.push({ at: `${file}:${i + 1}`, token, rule: rule.name });
        }
      }
    }
  });
  return found;
}

const SRC = fileURLToPath(new URL("..", import.meta.url));

function tsxFiles() {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => join(SRC, f));
}

describe("디자인 규칙", () => {
  it("src의 .tsx가 토큰 밖의 값을 쓰지 않는다", () => {
    const violations = tsxFiles().flatMap((path) =>
      findViolations(
        // ALLOW는 `/` 경로로 적는다. Windows의 `\` 구분자를 맞춘다.
        relative(join(SRC, ".."), path).replaceAll("\\", "/"),
        readFileSync(path, "utf8"),
      ),
    );
    const hints = Object.fromEntries(RULES.map((r) => [r.name, r.hint]));
    expect(
      violations.map(
        (v) => `${v.at} ${v.token} — ${v.rule} → ${hints[v.rule]}`,
      ),
    ).toEqual([]);
  });

  it("예외 목록이 실제로 쓰이는 곳만 가리킨다", () => {
    for (const a of ALLOW) {
      const source = readFileSync(join(SRC, "..", a.file), "utf8");
      expect(source, `${a.file} ${a.token}`).toContain(a.token);
    }
  });

  it.each([
    ['<p className="text-[14px]">', "text-[14px]"],
    ['<p className="sm:text-sm">', "text-sm"],
    ['<p className="leading-[1.6]">', "leading-[1.6]"],
    ['<div className="rounded-md">', "rounded-md"],
    ['<div className="rounded-t-[24px]">', "rounded-t-[24px]"],
    ['<div className="rounded">', "rounded"],
    ['<main className="max-w-3xl">', "max-w-3xl"],
    ['<main className="max-w-[680px]">', "max-w-[680px]"],
    ['<div className="gap-1.5">', "gap-1.5"],
    ['<div className="-mx-0.5">', "-mx-0.5"],
    ['<table className="border-spacing-0.5">', "border-spacing-0.5"],
    ['<div className="mt-[23px]">', "mt-[23px]"],
    ['<div className="bg-[#fff]">', "#fff"],
    ['<div className="text-white">', "text-white"],
    ['<div className="bg-red-500/50">', "bg-red-500"],
    ['import { cn } from "cn";', 'from "cn"'],
  ])("%s를 잡는다", (source, token) => {
    expect(findViolations("x.tsx", source).map((v) => v.token)).toContain(
      token,
    );
  });

  it.each([
    '<p className="text-body text-text-muted sm:text-title">',
    '<div className="rounded-xl rounded-t-2xl rounded-full rounded-none">',
    '<div className="max-w-narrow max-w-sm max-w-none">',
    '<div className="-mx-5 gap-3 px-4 pb-[env(safe-area-inset-bottom)]">',
    '<span className="leading-none size-1.5 w-[8.5rem]">',
    '<a href="#main">',
  ])("%s는 통과한다", (source) => {
    expect(findViolations("x.tsx", source)).toEqual([]);
  });
});
