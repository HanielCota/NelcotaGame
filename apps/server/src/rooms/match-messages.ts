import type { Match } from "@nelcota/game";
import type { PageMessage } from "@nelcota/protocol";

import type { Seat } from "./seats/seat";

export type MatchMessage = Extract<PageMessage, { kind: "bless" | "play" | "watch" }>;

/** What somebody asks for during a match. The match decides if they may. */
export function tellMatch(
  match: Match,
  { id, inbox }: Pick<Seat, "id" | "inbox">,
  message: MatchMessage,
): void {
  switch (message.kind) {
    case "bless":
      match.bless(id, message.blessing);
      break;
    case "play":
      inbox.add(message.commands, message.seen);
      break;
    case "watch":
      inbox.watching = message.friend;
      break;
  }
}
