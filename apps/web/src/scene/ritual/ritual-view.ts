import {
  altarOf,
  type GroundPoint,
  headingTo,
  landOf,
  type MatchEvent,
  metersBetween,
  type MiniBossKind,
  type Phase,
  pointAhead,
  ROSTERS,
  SUN_SLAB_RADIUS,
  type Surroundings,
} from "@nelcota/game";
import { Group } from "three";

import { BURSTS } from "../effects/burst-kinds";
import type { Splash } from "../effects/bursts";
import { createAltarSun } from "./altar-sun";
import { Awakening, type Tellers } from "./awakening";
import { type CreateTree, isMiniBoss, type TreeDrawing } from "./bound-tree";
import { createRootLight, type RootLight } from "./root-light";

export interface ShownRitual {
  readonly player: GroundPoint;
  readonly phase: Phase;
  readonly defeatedBosses: Surroundings["defeatedBosses"];
  readonly trees: Surroundings["trees"];
  readonly rite: { readonly share: number; readonly wakingSeconds: number | null };
  readonly events: readonly MatchEvent[];
}

/** Its trees are ready before the first match. */
const FIRST_PHASE = 1;

/** Farther than this from who plays, the camera never sees a tree. */
const SEEN_METERS = 34;

/** What leaves each bark. */
const CHIPS: Readonly<Record<MiniBossKind, Splash["burst"]>> = {
  stoneCashew: BURSTS.rocks,
  mudCashew: BURSTS.mud,
  goldCashew: BURSTS.coins,
  queenNut: BURSTS.thorns,
  crabCashew: BURSTS.shell,
  cactusCashew: BURSTS.thorns,
};

/** The roots reach the sun and never cover it. */
function borderOfSun(altar: GroundPoint, from: GroundPoint): GroundPoint {
  return pointAhead(altar, headingTo(altar, from), SUN_SLAB_RADIUS);
}

/** The first phases share their land and their trees. The end is the name of the bark in the rules. */
function keyOf(phase: Phase, boss: MiniBossKind): string {
  return `${landOf(phase).name}-bark-${boss}`;
}

/** One tree with the root that goes from it to the altar. */
interface Rooted {
  readonly place: GroundPoint;
  readonly tree: TreeDrawing;
  readonly root: RootLight;
}

/** The bound trees, the light that they give back and the sun that calls the last boss. */
export class RitualView {
  readonly object = new Group();
  private readonly createTree: CreateTree;
  private readonly tellers: Tellers;
  private readonly sun = createAltarSun();
  private readonly awakening: Awakening;
  private readonly rooted = new Map<string, Rooted>();
  private shown: readonly Rooted[] = [];
  private hasPlanted = false;

  constructor(createTree: CreateTree, tellers: Tellers) {
    this.createTree = createTree;
    this.tellers = tellers;
    this.awakening = new Awakening(tellers);
    this.object.add(this.sun.object, this.awakening.object);

    for (const [index, boss] of ROSTERS[FIRST_PHASE].minis.entries()) {
      if (isMiniBoss(boss)) {
        this.plant(FIRST_PHASE, boss, index);
      }
    }

    this.shown = [...this.rooted.values()]; // or a match that starts in another land would keep them
  }

  show({ player, phase, defeatedBosses, trees, rite, events }: ShownRitual, seconds: number): void {
    const now: Rooted[] = [];

    this.hasPlanted = false;

    for (const [index, { boss, bark }] of trees.entries()) {
      const rooted = isMiniBoss(boss) ? this.findRooted(phase, boss, index) : null;

      if (rooted === null || !isMiniBoss(boss)) {
        continue;
      }

      now.push(rooted);
      rooted.tree.object.visible = metersBetween(player, rooted.place) < SEEN_METERS;
      rooted.tree.show({ boss, bark, isHeld: !defeatedBosses.includes(boss) }, seconds);
      rooted.root.show(seconds, bark === 0);
    }

    this.hideOthers(now);
    this.sun.show({ phase, quarters: trees.map(({ bark }) => bark === 0), ...rite }, seconds);
    this.awakening.show(phase, rite.wakingSeconds, seconds);

    for (const event of events) {
      this.react(event, phase);
    }
  }

  aimAt(id: string | null): void {
    for (const [name, { tree }] of this.rooted) {
      tree.showHalo(id !== null && name.endsWith(`-${id}`));
    }
  }

  /** Null when there is no tree yet. A new one takes long to draw, so each picture makes only one. */
  private findRooted(phase: Phase, boss: MiniBossKind, index: number): Rooted | null {
    const known = this.rooted.get(keyOf(phase, boss));

    if (known !== undefined || this.hasPlanted) {
      return known ?? null;
    }

    this.hasPlanted = true;

    return this.plant(phase, boss, index);
  }

  private plant(phase: Phase, boss: MiniBossKind, index: number): Rooted | null {
    const place = landOf(phase).boundTrees[boss];

    if (place === undefined) {
      return null;
    }

    const tree = this.createTree(boss, place);
    const root = createRootLight(place, borderOfSun(altarOf(phase), place), index);
    const rooted = { place, tree, root };

    this.rooted.set(keyOf(phase, boss), rooted);
    this.object.add(tree.object, root.object);

    return rooted;
  }

  /** The trees of another land. */
  private hideOthers(now: readonly Rooted[]): void {
    for (const rooted of this.shown) {
      if (!now.includes(rooted)) {
        rooted.tree.object.visible = false;
        rooted.root.object.visible = false;
      }
    }

    this.shown = now;
  }

  private react(event: MatchEvent, phase: Phase): void {
    if (event.kind === "sunFilled") {
      this.tellers.throwBurst(BURSTS.gift, event, 0.4);
      this.tellers.shake(0.5);
    }

    if ((event.kind !== "barkStruck" && event.kind !== "treeFreed") || !isMiniBoss(event.boss)) {
      return;
    }

    if (event.kind === "treeFreed") {
      this.free(event, event.boss);

      return;
    }

    this.rooted.get(keyOf(phase, event.boss))?.tree.hit();
    this.tellers.throwBurst(event.isCracked ? CHIPS[event.boss] : BURSTS.glints, event, 1.1);
  }

  private free(place: GroundPoint, boss: MiniBossKind): void {
    this.tellers.throwBurst(CHIPS[boss], place, 0.8);
    this.tellers.throwBurst(CHIPS[boss], place, 1.5);
    this.tellers.throwBurst(BURSTS.manyPetals, place, 1.9);
    this.tellers.throwBurst(BURSTS.gift, place, 1.4);
    this.tellers.shake(0.45);
  }
}
