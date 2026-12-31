import { findPart } from "../page";
import { ChatField, type Sending } from "./chat-field";
import { type ChatLine, createChatLog } from "./chat-log";

export interface Chat {
  /** There is a room to talk to, with what was said in it until now. */
  enter: (lines: readonly ChatLine[]) => void;
  add: (line: ChatLine) => void;
  /** The server refused the last text, which returns to the field. */
  giveBack: () => void;
  /** Opens the field to write, if there is a room. */
  write: () => void;
  leave: () => void;
}

/** What the people of a room say to each other, over the room and over the match. */
export function createChat(longest: number, onSend: (typed: string) => Sending): Chat {
  const box = findPart("chat");
  const log = createChatLog(findPart("chat-log"));
  /** One in the bar of the room and one beside the map. */
  const buttons = [findPart("room-chat-button"), findPart("chat-button")];
  const field = new ChatField({ openers: buttons, longest, onSend, onChange: log.showEnd });

  function show(isHere: boolean): void {
    for (const part of [box, ...buttons]) {
      part.hidden = !isHere;
    }
  }

  function write(): void {
    if (box.hidden === false) {
      field.open();
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (field.isOpen) {
        field.close();

        return;
      }

      write();
    });
    // The field keeps the focus, so the second press closes it instead of opening it again.
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
  }

  return {
    enter(lines) {
      show(true); // a hidden list has no end to go to
      log.show(lines);
    },
    add: log.add,
    giveBack() {
      field.giveBack();
    },
    write,
    leave() {
      field.clear();
      log.show([]);
      show(false);
    },
  };
}
