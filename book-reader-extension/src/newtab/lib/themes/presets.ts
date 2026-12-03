import type { BuiltInThemeDef, PdfTint, ThemeMode } from "./types";

function definePreset(
  id: string,
  name: string,
  mode: ThemeMode,
  pdfTint: PdfTint,
): BuiltInThemeDef {
  return { id, name, mode, pdfTint, isCustom: false };
}

export const THEME_PRESETS: ReadonlyArray<BuiltInThemeDef> = [
  definePreset("light", "Light", "light", "theme"),
  definePreset("dark", "Dark", "dark", "theme"),
  definePreset("sepia", "Sepia", "light", "theme"),
  definePreset("solarized-light", "Solarized Light", "light", "theme"),
  definePreset("solarized-dark", "Solarized Dark", "dark", "theme"),
  definePreset("nord", "Nord", "dark", "theme"),
  definePreset("gruvbox-light", "Gruvbox Light", "light", "theme"),
  definePreset("gruvbox-dark", "Gruvbox Dark", "dark", "theme"),
  definePreset("dracula", "Dracula", "dark", "theme"),
  definePreset("tokyo-night", "Tokyo Night", "dark", "theme"),
  definePreset("paper", "Paper", "light", "theme"),
  definePreset("e-ink", "E-Ink", "light", "theme"),
  definePreset("rose-pine", "Rosé Pine", "dark", "theme"),
  definePreset("catppuccin-latte", "Catppuccin Latte", "light", "theme"),
  definePreset("catppuccin-mocha", "Catppuccin Mocha", "dark", "theme"),
] as const;

const PRESET_INDEX_BY_ID: ReadonlyMap<string, BuiltInThemeDef> = new Map(
  THEME_PRESETS.map((preset) => [preset.id, preset]),
);

export function getPresetById(presetId: string): BuiltInThemeDef | undefined {
  return PRESET_INDEX_BY_ID.get(presetId);
}

export function isKnownPresetId(presetId: string): boolean {
  return PRESET_INDEX_BY_ID.has(presetId);
}
