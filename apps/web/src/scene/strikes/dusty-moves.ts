import type { MatchEvent } from "@nelcota/game";

type StartedMove = Extract<MatchEvent, { kind: "started" }>["move"];

/** The moves that raise dust and leaves where they start. */
export const DUSTY_MOVES: ReadonlySet<StartedMove> = new Set([
  "dodge",
  "dash",
  "whirlwind",
  "skySword",
  "sunShot",
  "iceVolley",
  "batPounce",
  "nightfall",
  "umbralStep",
  "totalEclipse",
  "flameLane",
  "meteorCall",
  "oxRide",
  "peacockCall",
  "supremeRelease",
  "swordArena",
  "emperorRise",
  "finalCut",
  "thunderTop",
  "stormReturn",
  "ascension",
]);
