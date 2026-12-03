import { describe, it, expect, vi } from "vitest";
import {
  isInterceptableNewTabUrl,
  registerNewTabRedirect,
} from "../../src/background/service-worker";

describe("isInterceptableNewTabUrl", () => {
  it("matchesDiaStartPage", () => {
    // Dia navigates new tabs to its internal start page instead of
    // honouring chrome_url_overrides.newtab.
    expect(isInterceptableNewTabUrl("chrome://start-page/")).toBe(true);
  });

  it("leavesChromeNewTabAloneSoTheNativeOverrideKeepsAnEmptyAddressBar", () => {
    // Chrome reports chrome://newtab/ while it shows our override. A redirect
    // there swaps the page for the raw chrome-extension:// URL in the address bar.
    expect(isInterceptableNewTabUrl("chrome://newtab/")).toBe(false);
  });

  it("ignoresUndefinedUrl", () => {
    // onUpdated fires many times without a url change.
    expect(isInterceptableNewTabUrl(undefined)).toBe(false);
  });

  it("ignoresOrdinaryWebsites", () => {
    expect(isInterceptableNewTabUrl("https://example.com/")).toBe(false);
  });

  it("ignoresOurOwnNewTabPage", () => {
    // Must not redirect the page we just redirected to (would loop).
    expect(
      isInterceptableNewTabUrl(
        "chrome-extension://abcdef/src/newtab/index.html",
      ),
    ).toBe(false);
  });
});

interface FakeUpdatedListener {
  (
    tabId: number,
    changeInfo: { url?: string },
    tab: unknown,
  ): void;
}

function makeFakeChrome() {
  let listener: FakeUpdatedListener | null = null;
  const update = vi.fn();
  const api = {
    runtime: {
      getURL: (path: string) => `chrome-extension://abcdef/${path}`,
    },
    tabs: {
      onUpdated: {
        addListener: (fn: FakeUpdatedListener) => {
          listener = fn;
        },
      },
      update,
    },
  };
  return {
    api,
    update,
    fireUpdate: (tabId: number, url: string | undefined) =>
      listener?.(tabId, url === undefined ? {} : { url }, {}),
  };
}

describe("registerNewTabRedirect", () => {
  it("redirectsDiaStartPageToOurNewTab", () => {
    // Arrange
    const { api, update, fireUpdate } = makeFakeChrome();
    registerNewTabRedirect(api as never);

    // Act
    fireUpdate(7, "chrome://start-page/");

    // Assert
    expect(update).toHaveBeenCalledWith(7, {
      url: "chrome-extension://abcdef/src/newtab/index.html",
    });
  });

  it("leavesOrdinaryNavigationsAlone", () => {
    // Arrange
    const { api, update, fireUpdate } = makeFakeChrome();
    registerNewTabRedirect(api as never);

    // Act
    fireUpdate(7, "https://example.com/");
    fireUpdate(7, undefined);

    // Assert
    expect(update).not.toHaveBeenCalled();
  });
});
