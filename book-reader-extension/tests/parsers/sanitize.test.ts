import { describe, it, expect } from "vitest";
import {
  sanitizeEpubHtml,
  isSafeExternalUrl,
  extractPlainText,
} from "../../src/newtab/lib/parsers/sanitize";

describe("sanitizeEpubHtml", () => {
  it("strips scripts, event handlers, stylesheets, forms, and iframes", () => {
    const dirty = `
      <style>body { display: none !important; }</style>
      <script>alert(1)</script>
      <p onclick="alert(2)">Safe text</p>
      <iframe src="https://evil.example"></iframe>
      <form action="https://evil.example"><input type="text" /><button>Go</button></form>
      <meta http-equiv="refresh" content="0;url=https://evil.example" />
    `;
    const clean = sanitizeEpubHtml(dirty);
    expect(clean).toContain("Safe text");
    expect(clean).not.toMatch(/<style|<script|<iframe|<form|<input|<button|<meta|onclick/i);
  });

  it("blocks remote tracking images while keeping local blob and data images", () => {
    const html = `
      <img src="https://tracker.example/pixel.gif" alt="tracker" />
      <img src="http://tracker.example/pixel.png" srcset="https://tracker.example/2x.png 2x" />
      <img src="blob:chrome-extension://abc123/img-1" alt="local-blob" />
      <img src="data:image/png;base64,iVBORw0KGgo=" alt="local-data" />
    `;
    const clean = sanitizeEpubHtml(html);
    expect(clean).not.toContain("tracker.example");
    expect(clean).toContain("blob:chrome-extension://abc123/img-1");
    expect(clean).toContain("data:image/png;base64,iVBORw0KGgo=");
  });

  it("strips unsafe inline styles containing url(), @import, or fixed positioning", () => {
    const html = `
      <p style="background: url('https://tracker.example/bg.png')">Tracker bg</p>
      <div style="position: fixed; inset: 0; z-index: 9999">Overlay</div>
      <p style="text-align: center">Centered</p>
    `;
    const clean = sanitizeEpubHtml(html);
    expect(clean).not.toContain("tracker.example");
    expect(clean).not.toContain("position: fixed");
    expect(clean).toContain("text-align: center");
  });

  it("keeps relative intra-book links, anchor names/ids, and safe external links while stripping unsafe schemes", () => {
    const html = `
      <a name="sec.1" id="sec1">Anchor</a>
      <a href="chapter2.xhtml#part2">Next</a>
      <a href="#fn1">Footnote</a>
      <a href="https://example.com/book">External</a>
      <a href="mailto:author@example.com">Mail</a>
      <a href="javascript:alert(1)">Bad JS</a>
      <a href="file:///etc/passwd">Bad File</a>
      <a href="chrome://settings">Bad Chrome</a>
      <a href="//evil.example/path">Protocol Relative</a>
    `;
    const clean = sanitizeEpubHtml(html);
    expect(clean).toContain('name="sec.1"');
    expect(clean).toContain('id="sec1"');
    expect(clean).toContain('href="chapter2.xhtml#part2"');
    expect(clean).toContain('href="#fn1"');
    expect(clean).toContain('href="https://example.com/book"');
    expect(clean).toContain('href="mailto:author@example.com"');
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toContain("file:///");
    expect(clean).not.toContain("chrome://");
    expect(clean).not.toContain("//evil.example");
  });
});

describe("isSafeExternalUrl", () => {
  it("allows http, https, and mailto only", () => {
    expect(isSafeExternalUrl("https://example.com")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(true);
    expect(isSafeExternalUrl("mailto:test@example.com")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,<script>1</script>")).toBe(false);
    expect(isSafeExternalUrl("chrome://extensions")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
  });
});

describe("extractPlainText", () => {
  it("extracts readable text without HTML tags", () => {
    expect(extractPlainText("<p>Hello <strong>world</strong></p>")).toBe("Hello world");
    expect(extractPlainText("")).toBe("");
  });
});
