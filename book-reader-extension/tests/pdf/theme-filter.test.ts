import { describe, it, expect, beforeEach } from "vitest";
import { pdfThemeFilter } from "../../src/newtab/lib/themes/pdfThemeFilter";

const DARK = { foreground: "#f0ede8", background: "#242220" };
const SEPIA = { foreground: "#5b4636", background: "#fbf3df" };

function filterElementFor(cssFilter: string): Element | null {
  const id = /^url\(#(.+)\)$/.exec(cssFilter)?.[1];
  return id ? document.getElementById(id) : null;
}

/** The final transfer function maps gray 0 → foreground and gray 1 → background. */
function inkAndPaperRed(cssFilter: string): [number, number] {
  const transfers = filterElementFor(cssFilter)!.querySelectorAll("feComponentTransfer");
  const values = transfers[transfers.length - 1].querySelector("feFuncR")!.getAttribute("tableValues")!.split(" ").map(Number);
  return [Math.round(values[0] * 255), Math.round(values[values.length - 1] * 255)];
}

describe("pdfThemeFilter", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("recolorsToTheSecondThemeAfterASwitch", () => {
    const first = pdfThemeFilter(DARK);
    const second = pdfThemeFilter(SEPIA);

    expect(second).not.toBe(first);
    expect(inkAndPaperRed(first)).toEqual([0xf0, 0x24]);
    expect(inkAndPaperRed(second)).toEqual([0x5b, 0xfb]);
  });

  it("reusesTheSameFilterWhenSwitchingBack", () => {
    const first = pdfThemeFilter(DARK);
    pdfThemeFilter(SEPIA);

    expect(pdfThemeFilter(DARK)).toBe(first);
    expect(document.querySelectorAll(`[id="${/#(.+)\)/.exec(first)![1]}"]`)).toHaveLength(1);
  });

  it("acceptsShortHexColors", () => {
    expect(inkAndPaperRed(pdfThemeFilter({ foreground: "#000", background: "#fff" }))).toEqual([0, 255]);
  });

  it("returnsNoneForColorsItCannotParse", () => {
    expect(pdfThemeFilter({ foreground: "var(--x)", background: "#fff" })).toBe("none");
  });
});
