/** What somebody of the room said. */
export interface ChatLine {
  readonly nickname: string;
  readonly text: string;
  readonly isMine: boolean;
}

/** The oldest ones leave, so a long match does not fill the page. */
const MAX_LINES = 50;

/** How far from the last line still counts as reading it, in pixels. */
const NEAR_END = 24;

export interface ChatLog {
  /** Only these, instead of all the others. */
  show: (lines: readonly ChatLine[]) => void;
  add: (line: ChatLine) => void;
  showEnd: () => void;
}

/** Each part on its own, so letters that run from right to left do not move the name. */
function createLine({ nickname, text, isMine }: ChatLine): HTMLElement {
  const line = document.createElement("li");
  const name = document.createElement("bdi");
  const words = document.createElement("bdi");

  name.className = "name";
  name.textContent = nickname;
  words.textContent = text;
  line.toggleAttribute("data-mine", isMine);
  line.append(name, ": ", words);

  return line;
}

export function createChatLog(list: HTMLElement): ChatLog {
  function showEnd(): void {
    list.scrollTop = list.scrollHeight;
  }

  return {
    show(lines) {
      list.replaceChildren(...lines.map(createLine));
      showEnd();
    },
    add(line) {
      const isAtEnd = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_END;

      list.append(createLine(line));

      while (list.childElementCount > MAX_LINES) {
        list.firstElementChild?.remove();
      }

      // Who went up to read an old line stays there.
      if (isAtEnd) {
        showEnd();
      }
    },
    showEnd,
  };
}
