import type { Match } from "@nelcota/game";
import type { PageMessage } from "@nelcota/protocol";

import type { Seat } from "./room";

export type MatchMessage = Extract<PageMessage, { kind: "travel" | "bless" | "play" }>;

/** What somebody asks for during a match. The match decides if they may. */
export function tellMatch(
  match: Match,
  { id, inbox }: Pick<Seat, "id" | "inbox">,
  message: MatchMessage,
): void {
  switch (message.kind) {
    case "travel":
      match.travel(id, message.place);
      break;
    case "bless":
      match.bless(id, message.blessing);
      break;
    case "play":
      inbox.add(message.commands, message.seen);
      break;
  }
}
