import React from "react";
import { HighlightColor } from "../lib/highlights/types";
import Tooltip from "./Tooltip";

export type { HighlightColor };

export type ToolbarAction =
  | "highlight"
  | "remove_highlight"
  | "define"
  | "translate"
  | "search"
  | "explain";

export interface ToolbarPayload {
  color?: HighlightColor;
  highlightIds?: string[];
}

interface Props {
  rect: DOMRect;
  hasExplain: boolean;
  aiAvailable: boolean;
  isPdf?: boolean;
  overlappingHighlightIds?: string[];
  onAction: (action: ToolbarAction, payload?: ToolbarPayload) => void;
}

const COLOR_SWATCH: Record<HighlightColor, string> = {
  yellow: "#fde68a",
  green: "#bbf7d0",
  pink: "#fbcfe8",
  blue: "#bfdbfe",
};

export default function SelectionToolbar({ rect, hasExplain, aiAvailable, isPdf, overlappingHighlightIds, onAction }: Props) {
  const [showColors, setShowColors] = React.useState(false);
  const overlapping = overlappingHighlightIds ?? [];
  const hasOverlap = overlapping.length > 0;
  const keepSelectionAlive = React.useCallback((event: React.PointerEvent<HTMLElement>) => {
    event.preventDefault();
  }, []);
  const buttonClass = "text-xs !py-1 !px-2 clay-btn-white pointer-events-auto";

  const toolbarRef = React.useRef<HTMLDivElement>(null);
  // `flipBelow` is true when there's not enough room above the selection for
  // the toolbar + its hover tooltips. Inner Tooltips then render below buttons
  // so they don't clip off the top of the viewport.
  const [layout, setLayout] = React.useState<{ top: number; left: number; flipBelow: boolean } | null>(null);

  React.useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    const margin = 8;
    const innerTooltipRoom = 28; // height of a hover tooltip above a button
    const tbWidth = el.offsetWidth;
    const tbHeight = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Clamp horizontally so the centered toolbar (-translate-x-1/2) stays in view.
    const halfW = tbWidth / 2;
    const desiredCenter = rect.left + rect.width / 2;
    const left = Math.max(halfW + margin, Math.min(desiredCenter, vw - halfW - margin));

    // Prefer above the selection. Need room for toolbar height + hover tooltip
    // above it. If not enough room, flip below.
    const roomAbove = rect.top;
    const needsAbove = tbHeight + innerTooltipRoom + margin;
    let top: number;
    let flipBelow = false;
    if (roomAbove >= needsAbove) {
      top = rect.top - tbHeight - margin;
    } else {
      flipBelow = true;
      top = Math.min(rect.bottom + margin, vh - tbHeight - margin);
    }
    setLayout({ top, left, flipBelow });
  }, [rect.left, rect.top, rect.right, rect.bottom, rect.width, rect.height, showColors, hasOverlap, aiAvailable, hasExplain]);

  const tooltipPos: "top" | "bottom" = layout?.flipBelow ? "bottom" : "top";
  const positioned = layout !== null;

  return (
    <div
      ref={toolbarRef}
      data-selection-toolbar
      className="fixed z-50 -translate-x-1/2 clay-card flex items-center gap-1 !rounded-[1584px] px-2 py-1 shadow-md pointer-events-none select-none"
      style={{
        top: layout?.top ?? -9999,
        left: layout?.left ?? 0,
        visibility: positioned ? "visible" : "hidden",
      }}
    >
      {showColors ? (
        <>
          {(Object.keys(COLOR_SWATCH) as HighlightColor[]).map((c) => (
            <Tooltip key={c} label={`Highlight ${c}`} position={tooltipPos} delay={200}>
              <button
                aria-label={`Highlight ${c}`}
                className="w-6 h-6 rounded-full border border-oat pointer-events-auto"
                style={{ background: COLOR_SWATCH[c] }}
                onPointerDown={keepSelectionAlive}
                onClick={() => {
                  onAction("highlight", { color: c });
                  setShowColors(false);
                }}
              />
            </Tooltip>
          ))}
          <button
            className="text-xs px-2 text-silver pointer-events-auto"
            onPointerDown={keepSelectionAlive}
            onClick={() => setShowColors(false)}
          >
            cancel
          </button>
        </>
      ) : (
        <>
          {hasOverlap ? (
            <Tooltip label="Remove existing highlight" position={tooltipPos} delay={200}>
              <button
                className="text-xs !py-1 !px-2.5 clay-btn-white text-pomegranate-400 inline-flex items-center gap-1 pointer-events-auto"
                onPointerDown={keepSelectionAlive}
                onClick={() => onAction("remove_highlight", { highlightIds: overlapping })}
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.5 9a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1L12 4" />
                </svg>
                Remove
              </button>
            </Tooltip>
          ) : (
            <Tooltip label="Highlight selected text" position={tooltipPos} delay={200}>
              <button className={buttonClass} onPointerDown={keepSelectionAlive} onClick={() => setShowColors(true)}>
                Highlight
              </button>
            </Tooltip>
          )}
          <Tooltip label="Look up definition" position={tooltipPos} delay={200}>
            <button className={buttonClass} onPointerDown={keepSelectionAlive} onClick={() => onAction("define")}>
              Define
            </button>
          </Tooltip>
          {aiAvailable && (
            <Tooltip label="Translate to your language" position={tooltipPos} delay={200}>
              <button className={buttonClass} onPointerDown={keepSelectionAlive} onClick={() => onAction("translate")}>
                Translate
              </button>
            </Tooltip>
          )}
          <Tooltip label="Search on Google" position={tooltipPos} delay={200}>
            <button className={buttonClass} onPointerDown={keepSelectionAlive} onClick={() => onAction("search")}>
              Web
            </button>
          </Tooltip>
          {hasExplain && (
            <Tooltip label="Explain with AI" position={tooltipPos} delay={200}>
              <button className={buttonClass} onPointerDown={keepSelectionAlive} onClick={() => onAction("explain")}>
                Explain
              </button>
            </Tooltip>
          )}
        </>
      )}
    </div>
  );
}
