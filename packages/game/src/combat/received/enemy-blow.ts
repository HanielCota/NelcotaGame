import type { AttackTraits } from "../../enemies/attacks/attack";
import { ATTACKS } from "../../enemies/attacks/attacks";
import { isInShape, middleOf } from "../../enemies/attacks/shape";
import type { Blast, Enemy } from "../../enemies/enemy";
import { isSheltered, type Rock } from "../../enemies/ground/rocks";
import { type Dummy, DUMMY_STRIKE, isHitByDummy } from "../../training/dummies";
import type { LandedBlow } from "./late-blows";

/** What an attack says about its blows. The one of a mine says nothing. */
type BlowTraits = Partial<Pick<AttackTraits, "ailment" | "stopsAtRocks" | "healthShare">>;

/** What an attack of an enemy does to who is under it, with the rocks of the moment when it lands. */
export function blowOfBlast(
  foe: Enemy,
  { shape, damage, attack, isThrown }: Blast,
  rocks: readonly Rock[],
): LandedBlow {
  const { ailment, stopsAtRocks, healthShare }: BlowTraits = attack === null ? {} : ATTACKS[attack];
  const shelters = stopsAtRocks === undefined ? [] : rocks;

  return {
    foe,
    damage,
    healthShare: healthShare?.[foe.phase === 1 ? "first" : "later"],
    ailment: ailment ?? null,
    reaches: (body) => isInShape(shape, body) && !isSheltered(foe, body, shelters),
    thrownTo: isThrown ? middleOf(shape) : null,
  };
}

export function blowOfDummy(dummy: Dummy): LandedBlow {
  return {
    foe: dummy,
    damage: DUMMY_STRIKE.damage,
    ailment: null,
    reaches: (body) => isHitByDummy(dummy, body),
    thrownTo: null,
  };
}
