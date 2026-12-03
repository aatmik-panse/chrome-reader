import type { PdfPageColors } from "./pdfPageColors";

const SVG_NS = "http://www.w3.org/2000/svg";
const CONTAINER_ID = "pdf-theme-filters";
const GRAY_STEPS = 5;

// sRGB → linear light, so the gray value below is true luminance (same curve pdf.js uses).
const LINEARIZE_TABLE = Array.from({ length: 256 }, (_, i) => {
  const x = i / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}).join(" ");

type Rgb = readonly [number, number, number];

function parseHex(color: string): Rgb | null {
  const hex = color.trim().replace(/^#/, "");
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as unknown as Rgb;
}

function addTransfer(filter: Element, tables: readonly [string, string, string]): void {
  const transfer = document.createElementNS(SVG_NS, "feComponentTransfer");
  (["feFuncR", "feFuncG", "feFuncB"] as const).forEach((name, channel) => {
    const func = document.createElementNS(SVG_NS, name);
    func.setAttribute("type", "table");
    func.setAttribute("tableValues", tables[channel]);
    transfer.appendChild(func);
  });
  filter.appendChild(transfer);
}

function filterContainer(): Element {
  const existing = document.getElementById(CONTAINER_ID);
  if (existing) return existing;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.id = CONTAINER_ID;
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
  svg.appendChild(document.createElementNS(SVG_NS, "defs"));
  document.body.appendChild(svg);
  return svg.firstElementChild!;
}

/**
 * Returns a CSS `filter` value that recolors a rendered PDF page: dark ink becomes
 * `foreground` and white paper becomes `background`. Each color pair gets its own
 * SVG filter id, so a theme switch never reuses an old filter.
 * (pdf.js 3.11 `pageColors` keeps the first colors for the life of a document.)
 */
export function pdfThemeFilter(colors: PdfPageColors): string {
  const fg = parseHex(colors.foreground);
  const bg = parseHex(colors.background);
  if (!fg || !bg) return "none";

  const id = `pdf-theme-${[...fg, ...bg].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  if (document.getElementById(id)) return `url(#${id})`;

  const filter = document.createElementNS(SVG_NS, "filter");
  filter.id = id;
  filter.setAttribute("color-interpolation-filters", "sRGB");
  addTransfer(filter, [LINEARIZE_TABLE, LINEARIZE_TABLE, LINEARIZE_TABLE]);

  const gray = document.createElementNS(SVG_NS, "feColorMatrix");
  gray.setAttribute("type", "matrix");
  const luminance = "0.2126 0.7152 0.0722 0 0";
  gray.setAttribute("values", `${luminance} ${luminance} ${luminance} 0 0 0 1 0`);
  filter.appendChild(gray);

  const steps = (channel: number) =>
    Array.from({ length: GRAY_STEPS + 1 }, (_, i) => (fg[channel] + (i / GRAY_STEPS) * (bg[channel] - fg[channel])) / 255).join(" ");
  addTransfer(filter, [steps(0), steps(1), steps(2)]);

  filterContainer().appendChild(filter);
  return `url(#${id})`;
}
