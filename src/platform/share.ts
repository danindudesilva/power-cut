export type ShareOutcome = "shared" | "cancelled" | "copied" | "failed";

/** Tries the share sheet with the image, then with text only, then the clipboard. */
export async function shareResult(text: string, image: Blob | null): Promise<ShareOutcome> {
  const tries: ShareData[] = [{ text }];
  if (image) {
    const files = [new File([image], "power-cut.png", { type: "image/png" })];
    if (navigator.canShare?.({ text, files })) tries.unshift({ text, files });
  }
  if (navigator.share)
    for (const data of tries)
      try {
        await navigator.share(data);
        return "shared";
      } catch (error) {
        const name = error instanceof DOMException ? error.name : "";
        // InvalidState means a share sheet is already open.
        if (name === "AbortError" || name === "InvalidStateError") return "cancelled";
      }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return copyOldWay(text) ? "copied" : "failed";
  }
}

/** The clipboard API needs https. This also works on a phone opening the game over Wi-Fi. */
function copyOldWay(text: string): boolean {
  if (typeof document === "undefined") return false;
  const box = document.createElement("textarea");
  box.value = text;
  box.readOnly = true;
  box.style.cssText = "position:fixed;top:0;opacity:0;user-select:text;-webkit-user-select:text";
  document.body.append(box);
  const focused = document.activeElement;
  box.select();
  box.setSelectionRange(0, text.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
