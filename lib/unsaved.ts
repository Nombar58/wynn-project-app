/** A form made with useFormAction carries data-dirty from the first change until it is submitted. */
export const DIRTY_FORM = "form[data-dirty]";

let ask: ((go: () => void) => void) | null = null;

/** UnsavedGuard registers itself here as the one that asks. */
export function onAskLeave(fn: (go: () => void) => void) {
  ask = fn;
  return () => {
    if (ask === fn) ask = null;
  };
}

/** Closes a dialog, first asking if a form inside it has unsaved input. */
export function closeDialog(close: () => void) {
  if (ask && document.querySelector(`[role=dialog] ${DIRTY_FORM}`)) ask(close);
  else close();
}
