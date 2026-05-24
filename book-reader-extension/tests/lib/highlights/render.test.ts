import { describe, expect, it } from "vitest";
import { renderHighlights, clearHighlights } from "../../../src/newtab/lib/highlights/render";
import { buildAnchor } from "../../../src/newtab/lib/highlights/anchor";
import { Highlight } from "../../../src/newtab/lib/highlights/types";

function makeHighlight(plain: string, start: number, length: number, id: string, color: Highlight["color"] = "yellow"): Highlight {
  return {
    id,
    bookHash: "h",
    color,
    text: plain.slice(start, start + length),
    anchor: buildAnchor(plain, start, length, 0),
    createdAt: 0,
    updatedAt: 0,
  };
}

describe("renderHighlights (EPUB)", () => {
  it("wraps a single in-paragraph highlight", () => {
    const container = document.createElement("div");
    container.innerHTML = "<p>Hello world, this is a test.</p>";
    const plain = container.textContent ?? "";
    const h = makeHighlight(plain, 6, 5, "A"); // "world"
    renderHighlights(container, plain, 0, [h], () => {});
    const marks = container.querySelectorAll("mark[data-hl='A']");
    expect(marks.length).toBe(1);
    expect(marks[0].textContent).toBe("world");
  });

  it("wraps a highlight spanning inline element boundaries", () => {
    const container = document.createElement("div");
    container.innerHTML = "<p>Hello <em>brave new</em> world.</p>";
    const plain = container.textContent ?? "";
    // "brave new world" crosses </em>
    const start = plain.indexOf("brave");
    const h = makeHighlight(plain, start, "brave new world".length, "A");
    renderHighlights(container, plain, 0, [h], () => {});
    const marks = container.querySelectorAll("mark[data-hl='A']");
    expect(marks.length).toBeGreaterThan(1);
    const combined = Array.from(marks).map((m) => m.textContent).join("");
    expect(combined).toBe("brave new world");
  });

  it("wraps a highlight crossing paragraph boundary", () => {
    const container = document.createElement("div");
    container.innerHTML = "<p>First line.</p><p>Second line.</p>";
    const plain = container.textContent ?? "";
    const start = plain.indexOf("line.First");
    // Actually paragraphs concatenate without separators in textContent
    // plain = "First line.Second line."
    const idx = plain.indexOf("line.S");
    const h = makeHighlight(plain, idx, "line.Second".length, "A");
    renderHighlights(container, plain, 0, [h], () => {});
    const marks = container.querySelectorAll("mark[data-hl='A']");
    expect(marks.length).toBe(2);
    const combined = Array.from(marks).map((m) => m.textContent).join("");
    expect(combined).toBe("line.Second");
  });

  it("re-rendering with an added highlight preserves the original", () => {
    const container = document.createElement("div");
    container.innerHTML = "<p>The quick brown fox jumps over the lazy dog.</p>";
    const plain = container.textContent ?? "";

    const a = makeHighlight(plain, plain.indexOf("quick"), 5, "A");
    renderHighlights(container, plain, 0, [a], () => {});
    expect(container.querySelectorAll("mark[data-hl='A']").length).toBe(1);

    // Now add a second highlight and re-render
    const b = makeHighlight(plain, plain.indexOf("lazy"), 4, "B");
    renderHighlights(container, plain, 0, [a, b], () => {});

    const marksA = container.querySelectorAll("mark[data-hl='A']");
    const marksB = container.querySelectorAll("mark[data-hl='B']");
    expect(marksA.length).toBe(1);
    expect(marksB.length).toBe(1);
    expect(marksA[0].textContent).toBe("quick");
    expect(marksB[0].textContent).toBe("lazy");

    // And the whole textContent should still equal plain (no text duplication or loss)
    expect(container.textContent).toBe(plain);
  });

  it("clearHighlights returns container to original text-only state", () => {
    const container = document.createElement("div");
    container.innerHTML = "<p>The quick brown fox.</p>";
    const plain = container.textContent ?? "";
    const a = makeHighlight(plain, 4, 5, "A");
    const b = makeHighlight(plain, 10, 5, "B");
    renderHighlights(container, plain, 0, [a, b], () => {});
    clearHighlights(container);
    expect(container.querySelectorAll("mark[data-hl]").length).toBe(0);
    expect(container.textContent).toBe(plain);
  });
});
