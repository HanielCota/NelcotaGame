import type { Blessing } from "./blessings/blessings";
import type { MoveKind } from "./combat/action";
import type { StrikeKind } from "./combat/strikes";
import type { EnemyDeed } from "./enemies/horde";
import type { BossKind, EnemyKind } from "./enemies/traits";
import type { GroundPoint } from "./geometry/shapes";
import type { AilmentKind, Drain } from "./players/vitals/ailments";

/** What happened in one step, for who draws it or plays its sound. */
export type MatchEvent =
  | EnemyDeed
  /** The last blow on an enemy. It comes right after the hit that gave it. */
  | (GroundPoint & {
      readonly kind: "defeated";
      readonly who: string;
      readonly foe: string;
      readonly enemy: EnemyKind;
      readonly height: number;
      /** What each person of the match receives for it. */
      readonly coins: number;
    })
  /** Somebody started a move. */
  | (GroundPoint & {
      readonly kind: "started";
      readonly who: string;
      readonly move: MoveKind;
    })
  /** A blade, the wind or what falls from the sky arrived, even when nobody was there. An arrow only tells who or what it hit. */
  | {
      readonly kind: "landed";
      readonly who: string;
      readonly strike: StrikeKind;
      readonly from: GroundPoint;
      readonly to: GroundPoint;
    }
  | (GroundPoint & {
      readonly kind: "hit";
      readonly who: string;
      readonly strike: StrikeKind;
      readonly foe: string;
      readonly damage: number;
      /** Where the force comes from. */
      readonly from: GroundPoint;
    })
  /** A shield stopped most of the hit that comes right before it. */
  | (GroundPoint & { readonly kind: "blocked"; readonly foe: string })
  /** A guard took a blow. */
  | (GroundPoint & {
      readonly kind: "deflected";
      readonly who: string;
      readonly foe: string;
      readonly isPerfect: boolean;
    })
  | (GroundPoint & { readonly kind: "hurt"; readonly who: string; readonly damage: number })
  /** A blow of a boss left something on somebody. It comes right after that blow. */
  | (GroundPoint & {
      readonly kind: "afflicted";
      readonly who: string;
      readonly ailment: AilmentKind;
    })
  /** The mud took this much of the most health that somebody can have. It comes right after that blow. */
  | (GroundPoint & { readonly kind: "sapped"; readonly who: string; readonly health: number })
  /** The poison or a cut took this much health. */
  | (GroundPoint & Drain & { readonly kind: "drained"; readonly who: string })
  /** A heart from the ground, a defeated enemy or a hearth gave somebody this much more health. */
  | (GroundPoint & { readonly kind: "healed"; readonly who: string; readonly health: number })
  /** Embers cover somebody, and will take this much damage in their place. */
  | (GroundPoint & { readonly kind: "covered"; readonly who: string; readonly health: number })
  /** The embers took this much of a blow. What was left of it, if any, comes right after. */
  | (GroundPoint & { readonly kind: "absorbed"; readonly who: string; readonly health: number })
  /** In the night of the bat, the blood of who took a blow goes to who gave it. It comes right after that blow. */
  | (GroundPoint & {
      readonly kind: "fed";
      readonly who: string;
      /** 0 when who opens the night is already whole. */
      readonly health: number;
      /** If it is the blow that opens the night. */
      readonly isOpening: boolean;
      /** Where each one who was hit is. */
      readonly sources: readonly GroundPoint[];
    })
  /** Somebody drank one of theirs, and has this much more health. */
  | (GroundPoint & { readonly kind: "drank"; readonly who: string; readonly health: number })
  /** The health of somebody is over. It comes right after the blow that ended it. */
  | (GroundPoint & { readonly kind: "fell"; readonly who: string })
  /** Who fell stands again, beside the campfire. */
  | (GroundPoint & { readonly kind: "rose"; readonly who: string })
  /** A blow on the bark of a bound tree. While its boss lives, the bark only shines. */
  | (GroundPoint & {
      readonly kind: "barkStruck";
      readonly who: string;
      readonly boss: BossKind;
      readonly isCracked: boolean;
    })
  /** The bark broke, and the tree lives again. It comes right after the blow that did it. */
  | (GroundPoint & { readonly kind: "treeFreed"; readonly who: string; readonly boss: BossKind })
  /** The sun of the altar is full, and the last boss wakes up. */
  | (GroundPoint & { readonly kind: "sunFilled" })
  /** Somebody chose what a defeated boss gives. */
  | (GroundPoint & { readonly kind: "blessed"; readonly who: string; readonly blessing: Blessing })
  /** The last boss of the phase fell, and the coins of the phase are safe in the account of somebody. */
  | { readonly kind: "paid"; readonly who: string; readonly coins: number }
  /** The strongest skill is ready. */
  | { readonly kind: "powerFull"; readonly who: string };
