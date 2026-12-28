import { afterEach, describe, expect, it, vi } from "vitest";
import { shareResult } from "./share";

afterEach(() => vi.unstubAllGlobals());
const image = new Blob(["png"], { type: "image/png" });
const fail = (name: string) => () => Promise.reject(new DOMException("", name));
const browser = (navigator: object) => {
  vi.stubGlobal("navigator", navigator);
  vi.stubGlobal("document", undefined);
};

describe("shareResult", () => {
  it("shares the image with the text when it can", async () => {
    const share = vi.fn(async (_: ShareData) => {});
    browser({ share, canShare: () => true });
    expect(await shareResult("hello", image)).toBe("shared");
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0]).toMatchObject({ text: "hello", files: [{ type: "image/png" }] });
  });

  it("shares text only when images aren't supported or there is no image", async () => {
    const share = vi.fn(async () => {});
    browser({ share, canShare: () => false });
    expect(await shareResult("hello", image)).toBe("shared");
    browser({ share, canShare: () => true });
    expect(await shareResult("hello", null)).toBe("shared");
    expect(share.mock.calls).toEqual([[{ text: "hello" }], [{ text: "hello" }]]);
  });

  it("falls back from image to text to clipboard", async () => {
    const share = vi.fn(fail("NotAllowedError"));
    const writeText = vi.fn(async () => {});
    browser({ share, canShare: () => true, clipboard: { writeText } });
    expect(await shareResult("hello", image)).toBe("copied");
    expect(share).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("does nothing more when the player cancels", async () => {
    const share = vi.fn(fail("AbortError"));
    const writeText = vi.fn();
    browser({ share, canShare: () => true, clipboard: { writeText } });
    expect(await shareResult("hello", image)).toBe("cancelled");
    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("ignores a second tap while the share sheet is open", async () => {
    const writeText = vi.fn();
    browser({ share: fail("InvalidStateError"), canShare: () => true, clipboard: { writeText } });
    expect(await shareResult("hello", image)).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("says so when nothing works", async () => {
    browser({ clipboard: { writeText: fail("NotAllowedError") } });
    expect(await shareResult("hello", image)).toBe("failed");
  });
});
