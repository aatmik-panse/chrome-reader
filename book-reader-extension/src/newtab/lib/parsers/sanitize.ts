import DOMPurify from "dompurify";

const SAFE_EXTERNAL_URL_RE = /^(?:https?:|mailto:)/i;
const HAS_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const SAFE_MEDIA_URI_RE = /^(?:blob:|data:image\/)/i;
const UNSAFE_STYLE_RE = /url\s*\(|@import|expression\s*\(|position\s*:\s*fixed/i;

const FORBID_TAGS = [
  "style",
  "script",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "select",
  "textarea",
  "meta",
  "base",
  "link",
  "noscript",
];

const FORBID_ATTR = ["srcdoc", "formaction"];

let hookInstalled = false;

function isSafeSrcset(value: string): boolean {
  const candidates = value.split(",").map((part) => part.trim()).filter(Boolean);
  if (candidates.length === 0) return false;
  return candidates.every((candidate) => SAFE_MEDIA_URI_RE.test(candidate));
}

function ensureHooks(): void {
  if (hookInstalled) return;
  hookInstalled = true;

  DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
    const attrName = data.attrName.toLowerCase();
    const rawValue = (data.attrValue ?? "").trim();
    const tagName = node.nodeName.toLowerCase();

    if (attrName === "style") {
      if (UNSAFE_STYLE_RE.test(rawValue)) {
        data.keepAttr = false;
      }
      return;
    }

    if (attrName === "srcset") {
      if (!isSafeSrcset(rawValue)) {
        data.keepAttr = false;
      }
      return;
    }

    if (
      attrName === "src" ||
      attrName === "poster" ||
      attrName === "xlink:href" ||
      (attrName === "href" && tagName !== "a")
    ) {
      // Allow local SVG fragment references like `#clip0` on SVG elements.
      if (rawValue.startsWith("#") && attrName !== "src") return;
      if (!SAFE_MEDIA_URI_RE.test(rawValue)) {
        data.keepAttr = false;
      }
      return;
    }

    if (attrName === "href" && tagName === "a") {
      if (rawValue.startsWith("//")) {
        data.keepAttr = false;
        return;
      }
      if (HAS_SCHEME_RE.test(rawValue) && !SAFE_EXTERNAL_URL_RE.test(rawValue)) {
        data.keepAttr = false;
      }
    }
  });
}

/**
 * Returns true only for external URL schemes that the reader may open in a new tab.
 */
export function isSafeExternalUrl(rawHref: string): boolean {
  return SAFE_EXTERNAL_URL_RE.test(rawHref.trim());
}

/**
 * Sanitizes untrusted EPUB XHTML before rendering inside the extension page.
 * Strips scripts, stylesheets, forms, remote tracking URLs, and unsafe link schemes
 * while keeping local blob/data images and intra-book anchor links intact.
 */
export function sanitizeEpubHtml(rawHtml: string): string {
  if (!rawHtml) return "";
  ensureHooks();
  return DOMPurify.sanitize(rawHtml, {
    FORBID_TAGS,
    FORBID_ATTR,
    ADD_ATTR: ["name"],
    // Allow blob:, data:image/, relative paths, fragments, and safe external schemes.
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|blob):|data:image\/|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  });
}

/**
 * Extracts plain text from an HTML string without mutating the live DOM
 * or triggering speculative image fetches.
 */
export function extractPlainText(html: string): string {
  if (!html) return "";
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.body?.textContent ?? "";
  }
  return html.replace(/<[^>]*>/g, " ");
}
