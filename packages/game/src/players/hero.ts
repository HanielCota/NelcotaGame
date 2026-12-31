/** Who somebody plays with. Each one has their own weapon behind the same buttons. */
export const HEROES = [
  "swordswoman",
  "iceArcher",
  "vampireMaid",
  "eclipseMage",
  "gravityMage",
] as const;

export type HeroKind = (typeof HEROES)[number];
