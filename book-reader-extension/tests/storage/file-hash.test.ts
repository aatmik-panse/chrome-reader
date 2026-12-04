import { describe, it, expect } from "vitest";
import { computeFileHash } from "../../src/newtab/lib/storage";

describe("computeFileHash", () => {
  it("computes the standard lowercase SHA-256 hex digest using Web Crypto", async () => {
    const abc = new TextEncoder().encode("abc");
    expect(await computeFileHash(abc.buffer)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );

    const bytes = new TextEncoder().encode("instant-book-reader");
    expect(await computeFileHash(bytes.buffer)).toBe(
      "47f821970f1b6aafddfa40222db0387fa15490b3a2d847c94f92eaa292216395",
    );
  });

  it("matches the known SHA-256 digest for an empty buffer", async () => {
    const hash = await computeFileHash(new ArrayBuffer(0));
    expect(hash).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });
});
