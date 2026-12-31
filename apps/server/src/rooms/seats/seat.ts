import type { HeroKind, OutfitName, PlaceName } from "@nelcota/game";
import type { ServerMessage } from "@nelcota/protocol";

import type { Inbox } from "../inbox";

/** The way to the page of somebody. */
export interface Link {
  send: (message: ServerMessage) => void;
  close: (reason?: "notAllowed") => void;
}

/** The place of one person in a room. Only who has its ticket takes it back. */
export interface Seat {
  readonly slot: number;
  readonly id: string;
  readonly ticket: string;
  /** The id of their account. */
  readonly player: string;
  readonly place: PlaceName;
  nickname: string;
  /** Chosen before the match, and the same until its end. */
  hero: HeroKind;
  /** What this hero of theirs wears. */
  outfit: OutfitName | null;
  isReady: boolean;
  inbox: Inbox;
  /** Null after the connection was lost. */
  link: Link | null;
  awaySteps: number;
}
