/** A part of the page that the game cannot do without. */
export function findPart(id: string): HTMLElement {
  const part = document.getElementById(id);

  if (part === null) {
    throw new Error(`The page has no element with the id "${id}".`);
  }

  return part;
}

/** Writing the same text again would make the browser lay the page out again. */
export function setText(part: HTMLElement, text: string): void {
  if (part.textContent !== text) {
    part.textContent = text;
  }
}
