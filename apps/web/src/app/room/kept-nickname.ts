import { readNickname } from "@nelcota/protocol";

const STORAGE_KEY = "nelcota-nickname";

/** Null when nobody chose a nickname in this browser. */
export function loadNickname(): string | null {
  try {
    return readNickname(localStorage.getItem(STORAGE_KEY) ?? "");
  } catch (error) {
    console.warn("The browser did not open the saved nickname.", error);

    return null;
  }
}

export function saveNickname(nickname: string | null): void {
  try {
    if (nickname === null) {
      localStorage.removeItem(STORAGE_KEY);

      return;
    }

    localStorage.setItem(STORAGE_KEY, nickname);
  } catch (error) {
    console.warn("The nickname lasts only until the page closes.", error);
  }
}
