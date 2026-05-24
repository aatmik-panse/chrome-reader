import { Highlight } from "./types";
import { anchorRangeFromDom, resolveAnchor } from "./anchor";
import { mergeRectsByLine } from "./pdfRender";

export const COLOR_BG: Record<string, string> = {
  yellow: "rgba(253,224,71,0.55)",
  green: "rgba(134,239,172,0.55)",
  pink: "rgba(244,114,182,0.45)",
  blue: "rgba(147,197,253,0.55)",
};

export function clearHighlightOverlays(overlay: HTMLElement) {
  overlay.querySelectorAll("[data-epub-hl]").forEach((el) => el.remove());
}

/**
 * Render EPUB highlight overlays as absolutely-positioned divs inside a separate
 * `overlay` layer that sits as a sibling above the prose text but with
 * pointer-events:none. This decouples highlight visuals from the prose DOM
 * entirely, so they survive React re-renders of dangerouslySetInnerHTML,
 * mid-selection paints, and any other DOM churn that affects the text layer.
 *
 * `proseEl` is the .prose-reader element (for range resolution).
 * `overlayEl` is the sibling layer where overlays are appended.
 * `wrapperEl` is the positioning context (overlay coords are relative to it).
 */
export function renderEpubHighlightOverlays(
  wrapperEl: HTMLElement,
  proseEl: HTMLElement,
  overlayEl: HTMLElement,
  plainText: string,
  chapterIndex: number,
  highlights: Highlight[],
  onClick: (id: string, rect: DOMRect) => void
): void {
  clearHighlightOverlays(overlayEl);
  const wrapperRect = wrapperEl.getBoundingClientRect();
  for (const h of highlights) {
    if (h.anchor.chapterIndex !== chapterIndex) continue;
    const offsets = resolveAnchor(plainText, h.anchor);
    if (!offsets) continue;
    const range = anchorRangeFromDom(proseEl, offsets.startOffset, offsets.length);
    if (!range) continue;
    const lines = mergeRectsByLine(range.getClientRects());
    const color = COLOR_BG[h.color] ?? COLOR_BG.yellow;
    for (const r of lines) {
      const o = document.createElement("div");
      o.setAttribute("data-epub-hl", h.id);
      o.style.position = "absolute";
      o.style.left = `${r.left - wrapperRect.left}px`;
      o.style.top = `${r.top - wrapperRect.top}px`;
      o.style.width = `${r.right - r.left}px`;
      o.style.height = `${r.bottom - r.top}px`;
      o.style.background = color;
      o.style.borderRadius = "2px";
      // pointer-events stays `none` (inherited from parent layer). Overlays
      // sit below the prose text (z-index), so even with auto they would not
      // intercept clicks. Editing a highlight is done from the Highlights
      // panel; clicking the highlighted text just lets the user select normally.
      o.style.pointerEvents = "none";
      overlayEl.appendChild(o);
    }
  }
}

export function clearHighlights(container: HTMLElement) {
  container.querySelectorAll("mark[data-hl]").forEach((el) => {
    const parent = el.parentNode!;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
    parent.normalize();
  });
}

function collectTextNodesInRange(range: Range): Text[] {
  const ancestor = range.commonAncestorContainer;
  const root = ancestor.nodeType === Node.TEXT_NODE ? ancestor.parentNode : (ancestor as Node);
  if (!root) return [];
  const doc = root.ownerDocument ?? document;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let n = walker.nextNode();
  while (n) {
    const t = n as Text;
    const r = doc.createRange();
    r.selectNodeContents(t);
    const after = range.compareBoundaryPoints(Range.END_TO_START, r) >= 0;
    const before = range.compareBoundaryPoints(Range.START_TO_END, r) <= 0;
    if (!after && !before) nodes.push(t);
    n = walker.nextNode();
  }
  return nodes;
}

function wrapRangeAsHighlight(
  range: Range,
  id: string,
  color: string,
  onClick: (rect: DOMRect) => void
): boolean {
  // surroundContents() throws whenever the range partially selects a non-Text
  // node — which is true for almost any EPUB selection that spans inline tags
  // (<em>, <a>) or paragraph breaks. Wrap each intersecting text node's
  // selected slice in its own <mark> so cross-element selections work.
  const startContainer = range.startContainer;
  const startOffset = range.startOffset;
  const endContainer = range.endContainer;
  const endOffset = range.endOffset;
  const nodes = collectTextNodesInRange(range);
  if (nodes.length === 0) return false;

  let wrapped = false;
  for (const node of nodes) {
    // If this text node is already inside another highlight mark, skip it.
    // Without this, overlapping highlights produce nested <mark> elements and
    // the outer color visually replaces the inner — looking as if the older
    // highlight has been deleted.
    if ((node.parentElement?.closest("mark[data-hl]")) != null) continue;

    const start = node === startContainer ? startOffset : 0;
    const end = node === endContainer ? endOffset : node.data.length;
    if (end <= start) continue;

    let target: Text = node;
    if (end < target.data.length) target.splitText(end);
    if (start > 0) target = target.splitText(start);

    const doc = target.ownerDocument ?? document;
    const mark = doc.createElement("mark");
    mark.setAttribute("data-hl", id);
    mark.style.background = color;
    mark.style.borderRadius = "2px";
    mark.style.padding = "0 1px";
    mark.style.cursor = "pointer";
    mark.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick(mark.getBoundingClientRect());
    });
    const parent = target.parentNode;
    if (!parent) continue;
    parent.insertBefore(mark, target);
    mark.appendChild(target);
    wrapped = true;
  }
  return wrapped;
}

export function renderHighlights(
  container: HTMLElement,
  plainText: string,
  chapterIndex: number,
  highlights: Highlight[],
  onClick: (id: string, rect: DOMRect) => void
): void {
  clearHighlights(container);
  for (const h of highlights) {
    if (h.anchor.chapterIndex !== chapterIndex) continue;
    const offsets = resolveAnchor(plainText, h.anchor);
    if (!offsets) continue;
    const range = anchorRangeFromDom(container, offsets.startOffset, offsets.length);
    if (!range) continue;
    const color = COLOR_BG[h.color] ?? COLOR_BG.yellow;
    wrapRangeAsHighlight(range, h.id, color, (rect) => onClick(h.id, rect));
  }
}
