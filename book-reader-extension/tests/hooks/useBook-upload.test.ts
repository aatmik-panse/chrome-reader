import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { resetChromeStorageStub } from "../setup";

const parseEpubMock = vi.fn();
const generateThumbnailMock = vi.fn().mockResolvedValue(null);

vi.mock("../../src/newtab/lib/parsers/epub", () => ({
  parseEpub: (...args: unknown[]) => parseEpubMock(...args),
}));

vi.mock("../../src/newtab/lib/thumbnails", () => ({
  generateThumbnail: (...args: unknown[]) => generateThumbnailMock(...args),
}));

import { useBook } from "../../src/newtab/hooks/useBook";

function makeTestFile(content: string, name: string, type: string): File {
  const bytes = new TextEncoder().encode(content);
  const file = new File([bytes], name, { type });
  if (typeof file.arrayBuffer !== "function") {
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => bytes.buffer.slice(0),
    });
  }
  return file;
}

describe("useBook uploadBook", () => {
  beforeEach(() => {
    resetChromeStorageStub();
    parseEpubMock.mockReset();
    generateThumbnailMock.mockClear();
  });

  it("parses an uploaded EPUB once and disposes the prior EPUB on the next upload", async () => {
    const disposeFirst = vi.fn();
    const disposeSecond = vi.fn();

    parseEpubMock
      .mockResolvedValueOnce({
        title: "First Book",
        author: "Author A",
        chapters: [{ href: "c1", label: "Ch 1", content: "<p>one</p>" }],
        toc: [],
        book: {},
        resolveLink: () => null,
        dispose: disposeFirst,
      })
      .mockResolvedValueOnce({
        title: "Second Book",
        author: "Author B",
        chapters: [{ href: "c1", label: "Ch 1", content: "<p>two</p>" }],
        toc: [],
        book: {},
        resolveLink: () => null,
        dispose: disposeSecond,
      });

    const { result, unmount } = renderHook(() => useBook());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const firstFile = makeTestFile("epub-bytes-1", "first.epub", "application/epub+zip");
    await act(async () => {
      await result.current.uploadBook(firstFile);
    });

    expect(result.current.error).toBeNull();
    expect(parseEpubMock).toHaveBeenCalledTimes(1);
    expect(result.current.currentBook?.metadata.title).toBe("First Book");
    expect(disposeFirst).not.toHaveBeenCalled();

    const secondFile = makeTestFile("epub-bytes-2", "second.epub", "application/epub+zip");
    await act(async () => {
      await result.current.uploadBook(secondFile);
    });

    expect(result.current.error).toBeNull();
    expect(parseEpubMock).toHaveBeenCalledTimes(2);
    expect(disposeFirst).toHaveBeenCalledTimes(1);
    expect(result.current.currentBook?.metadata.title).toBe("Second Book");

    unmount();
    expect(disposeSecond).toHaveBeenCalledTimes(1);
  });
});
