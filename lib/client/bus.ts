/** Small window events so any button on the page can open the shared tools. */
export type CaptureTab = "note" | "clip";

export function openCapture(tab: CaptureTab = "note") {
  window.dispatchEvent(
    new CustomEvent<CaptureTab>("library:capture", { detail: tab }),
  );
}

export function openSearch(query = "") {
  window.dispatchEvent(
    new CustomEvent<string>("library:search", { detail: query }),
  );
}

export function celebrate(text: string) {
  window.dispatchEvent(
    new CustomEvent<string>("library:burst", { detail: text }),
  );
}

export function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

export const prefersLessMotion = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
