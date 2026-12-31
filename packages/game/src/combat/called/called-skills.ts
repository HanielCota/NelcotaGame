import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { isNow } from "../action";
import { type BatFlock, isCallingBats, landBatBite, stepBatFlock } from "../axe/bat-flock";
import {
  type FlyingAxe,
  isThrowingAxe,
  stepThrownAxe,
  throwAxe,
  type ThrownAxe,
} from "../axe/thrown-axe";
import { type ArrowRain, landArrowRain, stepArrowRain } from "../bow/arrow-rain";
import {
  type Arrow,
  type FlyingArrow,
  releasedArrow,
  shootArrow,
  steadyArrow,
  stepArrow,
} from "../bow/arrows";
import { RAIN_SHOT } from "../bow/bow-skills";
import type { Foe } from "../foe";
import { SKY_SWORD, WHIRLWIND } from "../skills";
import type { Strike } from "../strikes";
import { type FallingSword, landFallingSword, stepFallingSword } from "./falling-sword";
import {
  callWhirlwind,
  calmWhirlwind,
  landWhirlwind,
  stepWhirlwind,
  type Whirlwind,
} from "./whirlwind";

/** What leaves the body of who called it, and goes on alone. */
export interface Called {
  readonly whirlwinds: readonly Whirlwind[];
  readonly fallingSwords: readonly FallingSword[];
  readonly arrows: readonly Arrow[];
  readonly arrowRains: readonly ArrowRain[];
  readonly thrownAxes: readonly ThrownAxe[];
  readonly batFlocks: readonly BatFlock[];
}

/** What all of them have in common. */
interface CalledSkill extends GroundPoint {
  readonly id: string;
  readonly owner: string;
}

/** The same change for everything that was called, whatever it is. */
export function changeCalled(
  { whirlwinds, fallingSwords, arrows, arrowRains, thrownAxes, batFlocks }: Called,
  change: <Skill extends CalledSkill>(skills: readonly Skill[]) => readonly Skill[],
): Called {
  return {
    whirlwinds: change(whirlwinds),
    fallingSwords: change(fallingSwords),
    arrows: change(arrows),
    arrowRains: change(arrowRains),
    thrownAxes: change(thrownAxes),
    batFlocks: change(batFlocks),
  };
}

/** Who the skills meet on their way. */
export interface Field {
  /** Everybody that a blow can reach now. One blow may change it for the next one. */
  readonly readFoes: () => readonly Foe[];
  /** Who the wind does not lift, and stays around instead. */
  readonly readHeavy: () => readonly Foe[];
  /** Moves who is inside the wind with it. Without an after, the wind is over. */
  readonly blow: (before: Whirlwind, after: Whirlwind | null) => void;
  readonly land: (owner: string, strike: Strike) => void;
  /** Where somebody stands, or null when they left the match or fell. */
  readonly findOwner: (id: string) => GroundPoint | null;
}

/** Every skill that is on its way in a match. */
export class CalledSkills implements Called {
  whirlwinds: readonly Whirlwind[] = [];
  fallingSwords: readonly FallingSword[] = [];
  arrows: readonly FlyingArrow[] = [];
  arrowRains: readonly ArrowRain[] = [];
  thrownAxes: readonly FlyingAxe[] = [];
  batFlocks: readonly BatFlock[] = [];
  private readonly createId: () => string;
  private readonly chance: () => number;

  constructor(createId: () => string, chance: () => number) {
    this.createId = createId;
    this.chance = chance;
  }

  /** What leaves the body of somebody in this step of their action. */
  call(owner: string, player: Player): void {
    const { action } = player;

    if (action.kind === "whirlwind" && isNow(action, WHIRLWIND.releasesAt)) {
      this.whirlwinds = [...this.whirlwinds, callWhirlwind(this.createId(), owner, player)];
    }

    if (action.kind === "skySword" && isNow(action, SKY_SWORD.callsAt)) {
      this.fallingSwords = [...this.fallingSwords, this.dropOn(action.target, owner)];
    }

    if (action.kind === "arrowRain" && isNow(action, RAIN_SHOT.releasesAt)) {
      this.arrowRains = [...this.arrowRains, this.dropOn(action.target, owner)];
    }

    if (isThrowingAxe(player)) {
      this.thrownAxes = [...this.thrownAxes, throwAxe(this.createId(), owner, player)];
    }

    if (isCallingBats(player)) {
      this.batFlocks = [...this.batFlocks, this.dropOn(player, owner)];
    }

    const shot = releasedArrow(player);

    if (shot !== null) {
      const straight = shootArrow(this.createId(), owner, shot, player);

      this.arrows = [...this.arrows, steadyArrow(straight, player, this.chance)];
    }
  }

  /** Only a wind that already blows ends: a double press must not waste the one being called. */
  calm(owner: string): void {
    this.whirlwinds = this.whirlwinds.map((wind) =>
      wind.owner === owner ? calmWhirlwind(wind) : wind,
    );
  }

  step(field: Field): void {
    this.moveWinds(field);
    this.fallingSwords = this.fallingSwords.map(stepFallingSword).filter((sword) => sword !== null);
    this.landAll(this.whirlwinds, landWhirlwind, field);
    this.landAll(this.fallingSwords, landFallingSword, field);
    this.arrowRains = this.arrowRains.map(stepArrowRain).filter((rain) => rain !== null);
    this.landAll(this.arrowRains, landArrowRain, field);
    this.moveArrows(field);
    this.moveAxes(field);
    this.batFlocks = this.batFlocks
      .map((flock) => stepBatFlock(flock, field.findOwner(flock.owner)))
      .filter((flock) => flock !== null);
    this.landAll(this.batFlocks, landBatBite, field);
  }

  /** What starts on a place, and stays there or follows its owner. */
  private dropOn({ x, z }: GroundPoint, owner: string): FallingSword & ArrowRain & BatFlock {
    return { id: this.createId(), owner, x, z, steps: 0 };
  }

  private moveWinds({ readHeavy, blow }: Field): void {
    if (this.whirlwinds.length === 0) {
      return;
    }

    const heavy = readHeavy();

    this.whirlwinds = this.whirlwinds
      .map((wind) => {
        const next = stepWhirlwind(wind, heavy);

        blow(wind, next);

        return next;
      })
      .filter((wind) => wind !== null);
  }

  private landAll<Skill extends CalledSkill>(
    skills: readonly Skill[],
    land: (skill: Skill, foes: readonly Foe[]) => Strike | null,
    field: Field,
  ): void {
    for (const skill of skills) {
      const strike = land(skill, field.readFoes());

      if (strike !== null) {
        field.land(skill.owner, strike);
      }
    }
  }

  private moveArrows(field: Field): void {
    const flying: FlyingArrow[] = [];

    for (const before of this.arrows) {
      const { arrow, strike } = stepArrow(before, field.readFoes());

      if (strike !== null) {
        field.land(before.owner, strike);
      }

      if (arrow !== null) {
        flying.push(arrow);
      }
    }

    this.arrows = flying;
  }

  private moveAxes(field: Field): void {
    const flying: FlyingAxe[] = [];

    for (const before of this.thrownAxes) {
      const owner = field.findOwner(before.owner);
      const { axe, strike } = stepThrownAxe(before, owner, field.readFoes());

      if (strike !== null) {
        field.land(before.owner, strike);
      }

      if (axe !== null) {
        flying.push(axe);
      }
    }

    this.thrownAxes = flying;
  }
}
