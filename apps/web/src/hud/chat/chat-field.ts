import { findInput, findPart, setText } from "../page";

const TOO_FAST = "Muitas mensagens seguidas. Espere um pouco e envie de novo.";
const OFFLINE = "Sem conexão com a sala. Sua mensagem não foi enviada.";

/** What became of the text that somebody sent. */
export type Sending = "sent" | "empty" | "offline";

interface FieldOptions {
  /** The buttons that open and close it, which never count as leaving it. */
  readonly openers: readonly HTMLElement[];
  /** How many letters fit in one message. */
  readonly longest: number;
  readonly onSend: (typed: string) => Sending;
  /** The field opened or closed, which changes how much of the talk is seen. */
  readonly onChange: () => void;
}

/**
 * What had the focus of the keyboard, to give it back later. What only the mouse clicked is left
 * alone, or it would answer to the keys of the game.
 */
function findReturn(): HTMLElement | null {
  const focused = document.activeElement;

  return focused instanceof HTMLElement && focused.matches(":focus-visible") ? focused : null;
}

/** The field is there only while somebody writes, so the keys and the fingers go back to the game. */
export class ChatField {
  private readonly box = findPart("chat");
  private readonly hud = findPart("hud");
  private readonly form = findPart("chat-form");
  private readonly input = findInput("chat-text");
  private readonly note = findPart("chat-note");
  private readonly options: FieldOptions;
  private back: HTMLElement | null = null;
  private lastSent = "";

  constructor(options: FieldOptions) {
    this.options = options;
    this.input.maxLength = options.longest;
    this.listen();
  }

  get isOpen(): boolean {
    return this.form.hidden === false;
  }

  open(): void {
    setText(this.note, "");

    if (!this.isOpen) {
      this.back = findReturn();
      this.form.hidden = false;
      this.box.dataset["open"] = "";
      this.options.onChange();
    }

    this.input.focus();
  }

  /** What was typed and not sent waits in the field. */
  close(): void {
    const { back } = this;

    this.hide();
    this.input.blur();
    back?.focus();
  }

  /** The server refused the last text, which is not lost. */
  giveBack(): void {
    if (this.input.value === "") {
      this.input.value = this.lastSent;
    }

    setText(this.note, TOO_FAST);
  }

  /** Nothing of this room goes to the next one. */
  clear(): void {
    if (this.isOpen) {
      this.close();
    }

    this.input.value = "";
    this.lastSent = "";
    setText(this.note, "");
  }

  private listen(): void {
    this.box.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.isOpen) {
        event.preventDefault();
        event.stopPropagation(); // it closes only this, and does not open the menu
        this.close();
      }
    });
    this.box.addEventListener("focusout", ({ relatedTarget }) => {
      const isInside = relatedTarget instanceof Node && this.box.contains(relatedTarget);

      // Who only looks at another window comes back to what they were writing.
      if (this.isOpen && !isInside && document.hasFocus()) {
        this.hide();
      }
    });
    // Some phones leave the focus and the keyboard where they are when a finger touches the game.
    document.addEventListener("pointerdown", ({ target }) => {
      const parts = [this.box, ...this.options.openers];

      if (this.isOpen && target instanceof Node && !parts.some((part) => part.contains(target))) {
        this.close();
      }
    });
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.send();
    });
    findPart("chat-send").addEventListener("mousedown", (event) => {
      event.preventDefault(); // the keyboard of a phone stays open for the next line
    });
  }

  private send(): void {
    const sending = this.options.onSend(this.input.value);

    setText(this.note, sending === "offline" ? OFFLINE : "");

    if (sending === "offline") {
      return;
    }

    if (sending === "sent") {
      this.lastSent = this.input.value;
      this.input.value = "";
    }

    // In a match the hands go back to the fight. Before it, the talk goes on.
    if (sending === "empty" || this.hud.hidden === false) {
      this.close();
    }
  }

  private hide(): void {
    this.back = null;
    this.form.hidden = true;
    delete this.box.dataset["open"];
    this.options.onChange();
  }
}
