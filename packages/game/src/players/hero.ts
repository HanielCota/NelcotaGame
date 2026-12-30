/** Who somebody plays with. Each one has their own weapon behind the same buttons. */
export const HEROES = ["swordswoman", "hunter", "iceArcher"] as const;

export type HeroKind = (typeof HEROES)[number];
