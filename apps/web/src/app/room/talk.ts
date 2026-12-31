import { MAX_SPEECH, type PageMessage, readSpeech, type TalkNews } from "@nelcota/protocol";

import { createChat } from "../../hud/chat/chat";

export interface TalkDesk {
  /** What the server told, and who this person is in the room. */
  hear: (news: TalkNews, you: string) => void;
  /** Opens the field, if there is a chat where the person is. */
  write: () => void;
  /** The person left the room, and its chat stays there. */
  leave: () => void;
}

/** Joins the chat of the page to the room. `send` answers false when nobody would hear it. */
export function openTalk(send: (message: PageMessage) => boolean): TalkDesk {
  const chat = createChat(MAX_SPEECH, (typed) => {
    const text = readSpeech(typed);

    if (text === null) {
      return "empty";
    }

    return send({ kind: "say", text }) ? "sent" : "offline";
  });

  return {
    hear(news, you) {
      switch (news.kind) {
        case "talk":
          chat.enter(news.lines.map((line) => ({ ...line, isMine: line.who === you })));
          break;
        case "said":
          chat.add({ ...news.line, isMine: news.line.who === you });
          break;
        case "hushed":
          chat.giveBack();
          break;
      }
    },
    write: chat.write,
    leave: chat.leave,
  };
}
