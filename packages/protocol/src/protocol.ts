/* The only file that the page and the server import. */

/** Where the game server answers, on the same machine that serves the page. */
export const SERVER_PORT = 4181;
export const MATCH_PATH = "/match";

/**
 * Who loses the connection has this long to come back to the same place. It is enough to send the
 * invite by another app of a phone, which stops the page meanwhile.
 */
export const AWAY_SECONDS = 120;

export {
  ACCOUNTS_PATH,
  EXPECTED_ACCOUNT,
  MAX_EMAIL,
  MAX_PASSWORD,
  MAX_USERNAME,
  MIN_PASSWORD,
  MIN_USERNAME,
  type Account,
  readAccount,
  readOwnerName,
  readPassword,
  readUsername,
} from "./accounts";
export {
  type Call,
  type Contact,
  CONTACTS_PATH,
  type ContactsNews,
  type ContactsProblem,
  type ContactsRequest,
  MAX_CONTACTS,
  readContactsNews,
  readContactsRequest,
} from "./contacts";
export {
  type JoinMessage,
  MAX_COMMANDS,
  MAX_NICKNAME,
  MAX_PAGE_MESSAGE,
  MAX_SPEECH,
  type PageMessage,
  readNickname,
  readPageMessage,
  readRoomCode,
  readSpeech,
  ROOM_ALPHABET,
  ROOM_CODE_LENGTH,
  ROOM_PARAMETER,
} from "./page-messages";
export {
  type Goods,
  type HeroLevels,
  type PreferenceChange,
  type Preferences,
  type Profile,
  PROFILE_PATH,
  readPreferenceChange,
  readPreferences,
  readProfile,
  readShopOrder,
  readUpgradeOrder,
  SHOP_PATH,
  type ShopOrder,
  type UpgradeOrder,
  UPGRADES_PATH,
} from "./profile";
export {
  AT_REST,
  type Friend,
  type MatchState,
  MAX_PLAYERS,
  MAX_TALK_LINES,
  type Person,
  readServerMessage,
  writeServerMessage,
  STATE_FORMAT,
  type Refusal,
  type Result,
  type SeenDummy,
  type SeenEnemy,
  type SentEnemy,
  type SentMessage,
  type SentState,
  type ServerMessage,
  STEPS_PER_STATE,
  type TalkLine,
  type TalkNews,
  type WaitingRoom,
  type Welcome,
} from "./server-messages";
export { MAX_COINS } from "./values";
