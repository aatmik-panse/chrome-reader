import { useEffect, useState } from "react";
import { readThemePdfPageColors, type PdfPageColors } from "../lib/themes/pdfPageColors";

function samePageColors(a: PdfPageColors | null, b: PdfPageColors | null): boolean {
  return a?.foreground === b?.foreground && a?.background === b?.background;
}

/** Tracks the active theme's PDF page colors. It updates when applyTheme changes <html>. */
export function useThemePdfPageColors(): PdfPageColors | null {
  const [colors, setColors] = useState<PdfPageColors | null>(() => readThemePdfPageColors());

  useEffect(() => {
    const update = () => {
      const next = readThemePdfPageColors();
      setColors((prev) => (samePageColors(prev, next) ? prev : next));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "style", "class"],
    });
    return () => observer.disconnect();
  }, []);

  return colors;
}
