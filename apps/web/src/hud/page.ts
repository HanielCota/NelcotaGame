/** A part of the page that the game cannot do without. */
export function findPart(id: string): HTMLElement {
  const part = document.getElementById(id);

  if (part === null) {
    throw new Error(`The page has no element with the id "${id}".`);
  }

  return part;
}

/** A field of the page that the game cannot do without. */
export function findInput(id: string): HTMLInputElement {
  const input = findPart(id);

  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`The part "${id}" of the page is not a field.`);
  }

  return input;
}

/** Writing the same text again would make the browser lay the page out again. */
export function setText(part: HTMLElement, text: string): void {
  if (part.textContent !== text) {
    part.textContent = text;
  }
}

/** How much is left of something, from 0 to 1, for the styles. Also only when it changes. */
export function setShare(part: HTMLElement, share: number): void {
  const text = share.toFixed(3);

  if (part.style.getPropertyValue("--share") !== text) {
    part.style.setProperty("--share", text);
  }
}
