/* The only file that the page and the server import. */

/** Where the game server answers, on the same machine that serves the page. */
export const SERVER_PORT = 4181;
export const MATCH_PATH = "/match";

/** Who loses the connection has this long to come back to the same place. */
export const AWAY_SECONDS = 30;

export {
  type JoinMessage,
  MAX_COMMANDS,
  MAX_PAGE_MESSAGE,
  type PageMessage,
  readPageMessage,
  readRoomCode,
  ROOM_ALPHABET,
  ROOM_CODE_LENGTH,
} from "./page-messages";
export {
  type Friend,
  type MatchState,
  MAX_PLAYERS,
  type Person,
  readServerMessage,
  type Refusal,
  type SeenDummy,
  type SeenEnemy,
  type ServerMessage,
  STEPS_PER_STATE,
  type WaitingRoom,
  type Welcome,
} from "./server-messages";
