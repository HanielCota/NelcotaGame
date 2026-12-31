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
import { calledHearth, type Hearth, landHearth, stepHearth } from "../bonfire/hearth";
import {
  calledMeteor,
  landLavaMeteor,
  type LavaMeteor,
  stepLavaMeteor,
} from "../bonfire/lava-meteor";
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
import { novaAfter } from "../eclipse/dark-nova";
import {
  calledField,
  caughtBy,
  closeMoons,
  type LunarField,
  type OpenField,
  stepLunarField,
} from "../eclipse/lunar-field";
import { shardBrokenBy } from "../eclipse/moon-seal";
import { type Eclipse, firedEclipse, stepEclipse } from "../eclipse/total-eclipse";
import {
  isPulling,
  landRift,
  openedRift,
  stepUmbralRift,
  type UmbralRift,
} from "../eclipse/umbral-rift";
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
  readonly lunarFields: readonly LunarField[];
  readonly umbralRifts: readonly UmbralRift[];
  readonly hearths: readonly Hearth[];
  readonly lavaMeteors: readonly LavaMeteor[];
}

/** What all of them have in common. */
interface CalledSkill extends GroundPoint {
  readonly id: string;
  readonly owner: string;
}

/** The same change for everything that was called, whatever it is. */
export function changeCalled(
  called: Called,
  change: <Skill extends CalledSkill>(skills: readonly Skill[]) => readonly Skill[],
): Called {
  return {
    whirlwinds: change(called.whirlwinds),
    fallingSwords: change(called.fallingSwords),
    arrows: change(called.arrows),
    arrowRains: change(called.arrowRains),
    thrownAxes: change(called.thrownAxes),
    batFlocks: change(called.batFlocks),
    lunarFields: change(called.lunarFields),
    umbralRifts: change(called.umbralRifts),
    hearths: change(called.hearths),
    lavaMeteors: change(called.lavaMeteors),
  };
}

/** What a skill does to many enemies at once, besides hurting them. */
interface Crowd {
  /** Moves who is inside the wind with it. Without an after, the wind is over. */
  readonly blow: (before: Whirlwind, after: Whirlwind | null) => void;
  /** Leaves a new seal on who has these names. */
  readonly seal: (foes: readonly string[]) => void;
  /** Turns their seals into small eclipses, which break in this many steps. */
  readonly doom: (foes: readonly string[], steps: number) => void;
  /** Takes away one side of a seal. */
  readonly breakShard: (foe: string, side: number) => void;
  /** Brings who is around closer to the hole, only in this step. */
  readonly pull: (rift: UmbralRift) => void;
  /** Holds the feet of who has these names, only in this step. */
  readonly slow: (foes: readonly string[]) => void;
}

/** Who the skills meet on their way. */
export interface Field {
  /** Everybody that a blow can reach now. One blow may change it for the next one. */
  readonly readFoes: () => readonly Foe[];
  /** Who the wind does not lift, and stays around instead. */
  readonly readHeavy: () => readonly Foe[];
  readonly readCrowd: () => Crowd;
  readonly land: (owner: string, strike: Strike) => void;
  /** Null when they left the match or fell. */
  readonly findOwner: (id: string) => Pick<Player, "x" | "z" | "action"> | null;
}

/** Every skill that is on its way in a match. */
export class CalledSkills implements Called {
  whirlwinds: readonly Whirlwind[] = [];
  fallingSwords: readonly FallingSword[] = [];
  arrows: readonly FlyingArrow[] = [];
  arrowRains: readonly ArrowRain[] = [];
  thrownAxes: readonly FlyingAxe[] = [];
  batFlocks: readonly BatFlock[] = [];
  lunarFields: readonly OpenField[] = [];
  umbralRifts: readonly UmbralRift[] = [];
  hearths: readonly Hearth[] = [];
  lavaMeteors: readonly LavaMeteor[] = [];
  /** The page draws the beam from the gesture of who calls it, so nobody has to send it. */
  private eclipses: readonly Eclipse[] = [];
  private readonly createId: () => string;
  private readonly chance: () => number;

  constructor(createId: () => string, chance: () => number) {
    this.createId = createId;
    this.chance = chance;
  }

  /** Only what a page has to draw. */
  read(): Called {
    const { whirlwinds, fallingSwords, arrows, arrowRains, thrownAxes, batFlocks } = this;

    return {
      whirlwinds,
      fallingSwords,
      arrows,
      arrowRains,
      thrownAxes,
      batFlocks,
      lunarFields: this.lunarFields,
      umbralRifts: this.umbralRifts,
      hearths: this.hearths,
      lavaMeteors: this.lavaMeteors,
    };
  }

  /** What leaves the body of somebody in this step of their action. */
  call(owner: string, player: Player, foes: readonly Foe[]): void {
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
      // The night may call them again while they still fly, and nobody has more than two.
      const others = this.batFlocks.filter((flock) => flock.owner !== owner);

      this.batFlocks = [...others, this.dropOn(player, owner)];
    }

    this.callEclipse(owner, player);
    this.callFire(owner, player);

    const shot = releasedArrow(player, foes);

    if (shot !== null) {
      const straight = shootArrow(this.createId(), owner, shot, player);

      this.arrows = [...this.arrows, steadyArrow(straight, player, this.chance)];
    }
  }

  private callEclipse(owner: string, player: Player): void {
    const place = calledField(player);
    const hole = openedRift(player);
    const eclipse = firedEclipse(owner, player);

    if (place !== null) {
      this.lunarFields = [...this.lunarFields, { ...this.dropOn(place, owner), sealed: [] }];
    }

    if (hole !== null) {
      this.umbralRifts = [...this.umbralRifts, this.dropOn(hole, owner)];
    }

    if (eclipse !== null) {
      this.eclipses = [...this.eclipses, eclipse];
    }
  }

  private callFire(owner: string, player: Player): void {
    const hearth = calledHearth(player);
    const meteor = calledMeteor(player);

    if (hearth !== null) {
      this.hearths = [...this.hearths, this.dropOn(hearth, owner)];
    }

    if (meteor !== null) {
      this.lavaMeteors = [...this.lavaMeteors, this.dropOn(meteor, owner)];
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
    this.moveFields(field);
    this.moveRifts(field);
    this.moveEclipses(field);
    this.hearths = this.hearths.map(stepHearth).filter((hearth) => hearth !== null);
    this.landAll(this.hearths, landHearth, field);
    this.lavaMeteors = this.lavaMeteors.map(stepLavaMeteor).filter((meteor) => meteor !== null);
    this.landAll(this.lavaMeteors, landLavaMeteor, field);
  }

  /** What starts on a place, and stays there or follows its owner. */
  private dropOn(
    { x, z }: GroundPoint,
    owner: string,
  ): FallingSword & ArrowRain & BatFlock & UmbralRift & Hearth & LavaMeteor {
    return { id: this.createId(), owner, x, z, steps: 0 };
  }

  private moveWinds({ readHeavy, readCrowd }: Field): void {
    if (this.whirlwinds.length === 0) {
      return;
    }

    const heavy = readHeavy();

    this.whirlwinds = this.whirlwinds
      .map((wind) => {
        const next = stepWhirlwind(wind, heavy);

        readCrowd().blow(wind, next);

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
        this.answerDart(before, strike, field);
      }

      if (arrow !== null) {
        flying.push(arrow);
      }
    }

    this.arrows = flying;
  }

  /** What the darts of the scepter do besides their own blow. The crystals break no shard. */
  private answerDart({ owner, kind }: Arrow, strike: Strike, field: Field): void {
    if (kind !== "astralDart" && kind !== "strongDart") {
      return;
    }

    const struck = strike.hits.map(({ foe }) => foe.id);

    // Looked for again, because the blow may have defeated them.
    for (const foe of field.readFoes().filter(({ id }) => struck.includes(id))) {
      const broken = shardBrokenBy(strike, foe);

      if (broken !== null) {
        field.readCrowd().breakShard(foe.id, broken.side);
        field.land(owner, broken.strike);
      }
    }

    const nova = novaAfter(strike, field.readFoes());

    if (nova !== null) {
      field.land(owner, nova);
    }
  }

  private moveRifts(field: Field): void {
    this.umbralRifts = this.umbralRifts.map(stepUmbralRift).filter((rift) => rift !== null);

    for (const rift of this.umbralRifts.filter(isPulling)) {
      field.readCrowd().pull(rift);
    }

    this.landAll(this.umbralRifts, landRift, field);
  }

  /** Each circle seals each one only once, and slows them for as long as they stay. */
  private moveFields(field: Field): void {
    const moved = this.lunarFields.map(stepLunarField).filter((open) => open !== null);

    this.landAll(moved, closeMoons, field);
    this.lunarFields = moved.map((open) => {
      const caught = caughtBy(open, field.readFoes()).map(({ id }) => id);
      const fresh = caught.filter((id) => !open.sealed.includes(id));

      field.readCrowd().slow(caught);
      field.readCrowd().seal(fresh);

      return { ...open, sealed: [...open.sealed, ...fresh] };
    });
  }

  private moveEclipses(field: Field): void {
    const shining: Eclipse[] = [];

    for (const before of this.eclipses) {
      const isHeld = field.findOwner(before.owner)?.action.kind === "totalEclipse";
      const { eclipse, strike, caught, burstsIn } = stepEclipse(before, isHeld, field.readFoes());

      field.readCrowd().doom(caught, burstsIn);

      if (strike !== null) {
        field.land(before.owner, strike);
      }

      if (eclipse !== null) {
        shining.push(eclipse);
      }
    }

    this.eclipses = shining;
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
