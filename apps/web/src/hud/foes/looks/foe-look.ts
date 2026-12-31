import type { EnemyKind } from "@nelcota/game";

export interface FoeLook {
  readonly name: string;
  readonly picture: string;
}

/** Everybody who lives in a phase. The bosses of the others are not here. */
export type FoeLooks = Readonly<Partial<Record<EnemyKind, FoeLook>>>;
