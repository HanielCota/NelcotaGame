import { ATTACKS } from "../../enemies/attacks/attacks";
import { isInShape } from "../../enemies/attacks/shape";
import type { Blast, Enemy } from "../../enemies/enemy";
import { type Dummy, DUMMY_STRIKE, isHitByDummy } from "../../training/dummies";
import type { LandedBlow } from "./late-blows";

/** What an attack of an enemy does to who is under it. */
export function blowOfBlast(foe: Enemy, { shape, damage, attack }: Blast): LandedBlow {
  return {
    foe,
    damage,
    ailment: attack === null ? null : (ATTACKS[attack].ailment ?? null),
    reaches: (body) => isInShape(shape, body),
  };
}

export function blowOfDummy(dummy: Dummy): LandedBlow {
  return {
    foe: dummy,
    damage: DUMMY_STRIKE.damage,
    ailment: null,
    reaches: (body) => isHitByDummy(dummy, body),
  };
}
