/**
 * Background service worker.
 *
 * Some Chromium-based browsers — notably Dia (The Browser Company) — ignore the
 * `chrome_url_overrides.newtab` manifest declaration and instead navigate new
 * tabs to their own internal page (`chrome://start-page/`). When that happens
 * our reader never loads. This worker watches for those internal new-tab URLs
 * and redirects them to our actual new-tab page.
 *
 * In Chrome/Edge/Brave the override works natively and the tab URL stays
 * chrome://newtab/, which this worker leaves alone.
 */

/** Path of the reader new-tab page inside the built extension. */
const NEW_TAB_PAGE = "src/newtab/index.html";

/** Internal new-tab URLs we should hijack and replace with our reader. */
const INTERCEPTABLE_NEW_TAB_URLS = [
  "chrome://start-page/", // Dia
  // Never chrome://newtab/. Chrome reports that URL while it shows our override,
  // so a redirect there puts the raw chrome-extension:// URL in the address bar.
];

/**
 * True when `url` is a browser-internal new-tab page we want to replace with our
 * own. Returns false for missing URLs (onUpdated fires repeatedly without a url
 * change) and for our own extension page (avoids a redirect loop).
 */
export function isInterceptableNewTabUrl(url: string | undefined): boolean {
  if (!url) return false;
  return INTERCEPTABLE_NEW_TAB_URLS.some(
    (internal) => url === internal || url.startsWith(internal),
  );
}

type ChromeLike = {
  runtime: { getURL: (path: string) => string };
  tabs: {
    onUpdated: {
      addListener: (
        cb: (
          tabId: number,
          changeInfo: { url?: string },
          tab: unknown,
        ) => void,
      ) => void;
    };
    update: (tabId: number, props: { url: string }) => unknown;
  };
};

/**
 * Wire up the new-tab redirect on the given chrome API surface. Extracted from
 * the auto-registration below so it can be unit-tested with a fake API.
 */
export function registerNewTabRedirect(api: ChromeLike): void {
  const newTabUrl = api.runtime.getURL(NEW_TAB_PAGE);
  api.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (isInterceptableNewTabUrl(changeInfo.url)) {
      api.tabs.update(tabId, { url: newTabUrl });
    }
  });
}

// Register only when running as a real extension service worker. Under the test
// harness `chrome.tabs` is absent, so this stays dormant and the module can be
// imported safely.
declare const chrome: ChromeLike & { tabs?: { onUpdated?: unknown } };
if (
  typeof chrome !== "undefined" &&
  chrome.tabs?.onUpdated &&
  typeof (chrome.tabs.onUpdated as { addListener?: unknown }).addListener ===
    "function"
) {
  registerNewTabRedirect(chrome);
}
