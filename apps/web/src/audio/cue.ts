import type { Enemy, Finale, GroundPoint, MatchEvent, Phase, Player } from "@nelcota/game";

import type { EffectName } from "./mixer/sound-files";

/** One sound to play now. Without a spot, it comes from the person of the page. */
export interface Cue {
  readonly name: EffectName;
  readonly spot?: GroundPoint;
  /** Over the usual volume of the sound. */
  readonly share?: number;
  readonly waitSeconds?: number;
}

/** What is heard of somebody. */
export type HeardBody = Pick<Player, "x" | "z" | "hero" | "speed" | "action"> & {
  /** Since the action started. */
  readonly actionSeconds: number;
};

/** What is heard of a match between two pictures. */
export interface HeardMatch {
  readonly player: HeardBody;
  /** From where the person listens, when it is not from their own body. */
  readonly ear?: GroundPoint;
  readonly friends: readonly (HeardBody & { readonly id: string })[];
  readonly enemies: readonly Enemy[];
  readonly events: readonly MatchEvent[];
  readonly phase: Phase;
  readonly defeatedBosses: readonly string[];
  readonly finale: Finale | null;
  /** Where Riquinho starts to laugh. It is not in the match, only in the page. */
  readonly laugh?: GroundPoint | null;
}
