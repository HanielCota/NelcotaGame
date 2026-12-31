/** Who somebody plays with. Each one has their own weapon behind the same buttons. */
export const HEROES = [
  "swordswoman",
  "iceArcher",
  "vampireMaid",
  "eclipseMage",
  "bonfireMage",
  "gravityMage",
  "leafSwordsman",
  "stormRunner",
] as const;

export type HeroKind = (typeof HEROES)[number];
