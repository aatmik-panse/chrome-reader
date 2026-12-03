/**
 * Colors that pdf.js uses to recolor a PDF page so it matches the active theme.
 * pdf.js maps dark ink to `foreground` and white paper to `background`
 * (its `pageColors` render option).
 */
export interface PdfPageColors {
  readonly foreground: string;
  readonly background: string;
}

const FOREGROUND_TOKEN = "--black";
const BACKGROUND_TOKEN = "--white";

/** Reads the active theme's text and card colors. Returns null when the tokens are not set. */
export function readThemePdfPageColors(): PdfPageColors | null {
  const style = getComputedStyle(document.documentElement);
  const foreground = style.getPropertyValue(FOREGROUND_TOKEN).trim();
  const background = style.getPropertyValue(BACKGROUND_TOKEN).trim();
  if (!foreground || !background) return null;
  return { foreground, background };
}
