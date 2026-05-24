import { Highlight } from "./types";
import { anchorRangeFromDom, resolveAnchor } from "./anchor";

export const PDF_COLOR_BG: Record<string, string> = {
  yellow: "rgba(253,224,71,0.45)",
  green: "rgba(134,239,172,0.45)",
  pink: "rgba(244,114,182,0.40)",
  blue: "rgba(147,197,253,0.45)",
};

export function clearPdfHighlights(pageWrapper: HTMLElement) {
  pageWrapper.querySelectorAll("[data-pdf-hl]").forEach((el) => el.remove());
}

interface LineBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * PDF.js renders each text item as its own absolutely-positioned span. A Range
 * spanning many spans yields one rect per span via getClientRects(), and adjacent
 * spans on the same line frequently overlap by sub-pixels. Each rect becomes a
 * separate alpha overlay, so overlaps composite into visibly darker patches.
 * Merging rects whose vertical centers are within ~60% of line height into a
 * single per-line box gives one clean overlay per line.
 */
export function mergeRectsByLine(rectList: DOMRectList | DOMRect[]): LineBox[] {
  const items: LineBox[] = [];
  const len = (rectList as DOMRectList).length;
  for (let i = 0; i < len; i++) {
    const r = (rectList as DOMRectList)[i] as DOMRect;
    if (r.width < 1 || r.height < 1) continue;
    items.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  }
  if (items.length === 0) return [];
  items.sort((a, b) => a.top - b.top || a.left - b.left);
  const lines: LineBox[] = [];
  for (const r of items) {
    const last = lines[lines.length - 1];
    if (last) {
      const lastCenter = (last.top + last.bottom) / 2;
      const rCenter = (r.top + r.bottom) / 2;
      const tolerance = Math.min(last.bottom - last.top, r.bottom - r.top) * 0.6;
      if (Math.abs(lastCenter - rCenter) <= tolerance) {
        last.left = Math.min(last.left, r.left);
        last.right = Math.max(last.right, r.right);
        last.top = Math.min(last.top, r.top);
        last.bottom = Math.max(last.bottom, r.bottom);
        continue;
      }
    }
    lines.push({ ...r });
  }
  return lines;
}

/**
 * Render highlight overlays as absolutely-positioned divs inside the page wrapper.
 * The page wrapper must be `position: relative` (PdfPage already sets this).
 * `pageWrapper` contains canvas + textLayer; we measure rects relative to pageWrapper's
 * bounding box.
 */
export function renderPdfHighlights(
  pageWrapper: HTMLElement,
  textLayer: HTMLElement,
  highlights: Highlight[],
  onClick: (id: string, rect: DOMRect) => void
): void {
  clearPdfHighlights(pageWrapper);
  const plainText = textLayer.textContent ?? "";
  const wrapperRect = pageWrapper.getBoundingClientRect();
  for (const h of highlights) {
    const offsets = resolveAnchor(plainText, h.anchor);
    if (!offsets) continue;
    const range = anchorRangeFromDom(textLayer, offsets.startOffset, offsets.length);
    if (!range) continue;
    const lines = mergeRectsByLine(range.getClientRects());
    for (const r of lines) {
      const overlay = document.createElement("div");
      overlay.setAttribute("data-pdf-hl", h.id);
      overlay.style.position = "absolute";
      overlay.style.left = `${r.left - wrapperRect.left}px`;
      overlay.style.top = `${r.top - wrapperRect.top}px`;
      overlay.style.width = `${r.right - r.left}px`;
      overlay.style.height = `${r.bottom - r.top}px`;
      overlay.style.background = PDF_COLOR_BG[h.color] ?? PDF_COLOR_BG.yellow;
      overlay.style.borderRadius = "2px";
      overlay.style.pointerEvents = "auto";
      overlay.style.cursor = "pointer";
      overlay.style.zIndex = "1"; // above canvas (z-index 0), below textLayer (z-index 2)
      overlay.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick(h.id, overlay.getBoundingClientRect());
      });
      pageWrapper.appendChild(overlay);
    }
  }
}
