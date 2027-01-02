import { describe, expect, it } from "vitest";

import { interceptedHref, type LinkClick } from "./use-unsaved-changes-guard";

const current = "https://moa.test/journal/abc/edit";

const click = (overrides: Partial<LinkClick> = {}): LinkClick => ({
  href: "https://moa.test/journal",
  target: "",
  download: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
  ...overrides,
});

describe("interceptedHref", () => {
  it("앱 안 다른 화면으로 가는 일반 클릭은 이동할 경로를 돌려준다", () => {
    expect(interceptedHref(click(), current)).toBe("/journal");
    expect(
      interceptedHref(
        click({ href: "https://moa.test/journal?page=2#top" }),
        current,
      ),
    ).toBe("/journal?page=2#top");
  });

  it("새 탭·새 창·다운로드로 여는 클릭은 화면을 떠나지 않으므로 통과시킨다", () => {
    expect(interceptedHref(click({ metaKey: true }), current)).toBeNull();
    expect(interceptedHref(click({ ctrlKey: true }), current)).toBeNull();
    expect(interceptedHref(click({ shiftKey: true }), current)).toBeNull();
    expect(interceptedHref(click({ altKey: true }), current)).toBeNull();
    expect(interceptedHref(click({ button: 1 }), current)).toBeNull();
    expect(interceptedHref(click({ target: "_blank" }), current)).toBeNull();
    expect(interceptedHref(click({ download: true }), current)).toBeNull();
  });

  it("target이 _self면 같은 탭 이동으로 본다", () => {
    expect(interceptedHref(click({ target: "_self" }), current)).toBe(
      "/journal",
    );
  });

  it("외부 링크는 beforeunload에 맡기고 통과시킨다", () => {
    expect(
      interceptedHref(click({ href: "https://example.com/" }), current),
    ).toBeNull();
  });

  it("같은 화면 안 이동(해시만 다름)은 통과시킨다", () => {
    expect(interceptedHref(click({ href: current }), current)).toBeNull();
    expect(
      interceptedHref(click({ href: `${current}#body` }), current),
    ).toBeNull();
  });

  it("이미 다른 핸들러가 막은 클릭은 건드리지 않는다", () => {
    expect(
      interceptedHref(click({ defaultPrevented: true }), current),
    ).toBeNull();
  });
});
