import { useLayoutEffect, useState, useCallback, RefObject } from "react";

interface Position {
  top: number;
  left: number;
}

/**
 * Position a popup anchored under (or above) a selection rect, clamped to the
 * viewport. Popups normally appear below the rect at its left edge; if there's
 * not enough room below they flip above, and the horizontal position is clamped
 * so the popup stays fully on-screen at the right and left edges.
 *
 * Takes a ref to the popup element (so callers can share it with click-outside
 * hooks). Returns a position that is null until first measurement — render with
 * visibility:hidden until measured to avoid a flash at unclamped coordinates.
 */
export function useAnchoredPopupPosition(
  ref: RefObject<HTMLElement | null>,
  rect: DOMRect,
  margin = 8
) {
  const [pos, setPos] = useState<Position | null>(null);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect.left;
    if (left + w > vw - margin) left = vw - margin - w;
    if (left < margin) left = margin;

    let top = rect.bottom + margin;
    if (top + h > vh - margin) {
      const above = rect.top - margin - h;
      // Prefer above when below would clip, but only if above has room;
      // otherwise pin to the bottom of the viewport.
      top = above >= margin ? above : Math.max(margin, vh - margin - h);
    }
    setPos({ top, left });
  }, [ref, rect.left, rect.right, rect.top, rect.bottom, margin]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, ref]);

  return pos;
}
