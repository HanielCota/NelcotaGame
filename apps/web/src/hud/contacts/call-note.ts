import { findPart, setText } from "../page";

interface CallActions {
  onEnter: () => void;
  onDismiss: () => void;
}

/** The note over the game that tells who calls the person of this page. Null hides it. */
export function createCallNote({
  onEnter,
  onDismiss,
}: CallActions): (caller: string | null) => void {
  const note = findPart("call");
  const text = findPart("call-text");
  const buttons = findPart("call-buttons");

  findPart("call-enter").addEventListener("click", onEnter);
  findPart("call-dismiss").addEventListener("click", onDismiss);
  // The mouse does not take the focus from the game, or the next Space would press a button.
  note.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });

  return (caller) => {
    // The text stays in the page even when it is empty, or it would not be read aloud when it arrives.
    setText(text, caller === null ? "" : `${caller} chamou você para jogar.`);
    buttons.hidden = caller === null;
  };
}
