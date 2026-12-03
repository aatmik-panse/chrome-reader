import { describe, it, expect, afterEach } from "vitest";
import { readThemePdfPageColors } from "../../src/newtab/lib/themes/pdfPageColors";
import { THEME_PRESETS } from "../../src/newtab/lib/themes/presets";

describe("readThemePdfPageColors", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("style");
  });

  it("mapsThemeTextColorToForegroundAndCardColorToBackground", () => {
    document.documentElement.style.setProperty("--black", "#f0ede8");
    document.documentElement.style.setProperty("--white", "#242220");

    expect(readThemePdfPageColors()).toEqual({ foreground: "#f0ede8", background: "#242220" });
  });

  it("returnsNullWhenThemeTokensAreMissing", () => {
    expect(readThemePdfPageColors()).toBeNull();
  });
});

describe("preset PDF tint", () => {
  it("makesEveryBuiltInPresetMatchItsThemeColorsInPdfs", () => {
    for (const preset of THEME_PRESETS) {
      expect(preset.pdfTint).toBe("theme");
    }
  });
});
