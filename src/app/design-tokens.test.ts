import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * globals.css의 색 토큰이 DESIGN §2·§10의 대비 기준(텍스트 AA 4.5, 포커스 링 3)을 지키는지 본다.
 * 새 텍스트 조합을 쓰기 시작하면 여기에 먼저 추가한다.
 */

const css = readFileSync(
  fileURLToPath(new URL("./globals.css", import.meta.url)),
  "utf8",
);

function tokens(selector: ":root" | ".dark") {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, k, v]) => [
      k,
      v,
    ]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SURFACES = ["canvas", "paper", "surface-soft"];

type Pair = [fg: string, bg: string, min: number];

const on = (fg: string, bgs: string[], min = 4.5): Pair[] =>
  bgs.map((bg) => [fg, bg, min]);

const PAIRS: Pair[] = [
  ...on("text", [...SURFACES, "selected"]),
  ...on("text-muted", SURFACES),
  ...on("link", [...SURFACES, "selected"]),
  ...on("action-fg", ["action", "action-hover"]),
  ...["danger", "warning", "success"].flatMap((s) =>
    on(`${s}-fg`, [`${s}-bg`, ...SURFACES]),
  ),
  // 포커스 링은 텍스트가 아닌 UI 요소라 3:1(WCAG 1.4.11)
  ...on("focus-ring", SURFACES, 3),
];

describe.each([":root", ".dark"] as const)("%s 토큰 대비", (selector) => {
  const t = tokens(selector);
  const light = tokens(":root");
  // .dark에 없는 토큰은 라이트 값을 이어받는다.
  const value = (name: string) => t[name] ?? light[name];

  it.each(PAIRS)("%s on %s ≥ %d", (fg, bg, min) => {
    expect(value(fg), fg).toBeDefined();
    expect(value(bg), bg).toBeDefined();
    expect(contrast(value(fg), value(bg))).toBeGreaterThanOrEqual(min);
  });
});
