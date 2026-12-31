import { isBossFoe } from "../../../enemies/bosses";
import { isEnemy } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import type { Player } from "../../../players/player";
import { stepsIn } from "../../../time";
import type { Field } from "../../called/field";
import type { Foe } from "../../foe";
import { GRAVITY } from "../gravity-skills";
import {
  floatingAround,
  isCollapsing,
  landCrush,
  type OpenCollapse,
  spotsOf,
  stepCollapse,
} from "./collapse";
import { roomNear } from "./landing";
import { hasLanded, type HeldGrasp, passGrasp, stepGrasp } from "./levitation-grasp";
import { crashOf, type Flung, flungBy, stepFlung } from "./repulsion";
import { throwableAt } from "./throwables";

/** The step that comes takes one away before the enemy moves, and the blows of the next one still count. */
const WEAK_STEPS = 2;

/** How long somebody is still weak after this step. A boss is not lifted again right after it comes down. */
function weakStepsOf(foe: Foe | undefined): number {
  return isBossFoe(foe) ? stepsIn(GRAVITY.bossWeakSeconds) : WEAK_STEPS;
}

/** Everything that the gravity mages hold in the air, or have just thrown. */
export class GravityForces {
  grasps: readonly HeldGrasp[] = [];
  collapses: readonly OpenCollapse[] = [];
  private flung: readonly Flung[] = [];
  private readonly createId: () => string;
  private readonly chance: () => number;

  constructor(createId: () => string, chance: () => number) {
    this.createId = createId;
    this.chance = chance;
  }

  /** What starts in this step of the action of somebody. */
  call(owner: string, player: Player, foes: readonly Foe[]): void {
    const { x, z } = player;

    this.hold(owner, player);

    if (isCollapsing(player)) {
      const floating = floatingAround(player, foes);

      this.collapses = [
        ...this.collapses,
        { id: this.createId(), owner, x, z, steps: 0, floating, crash: null },
      ];
    }

    this.flung = [...this.flung, ...flungBy(owner, player, foes)];
  }

  /** What has just left the ground in the hand of somebody. */
  private hold(owner: string, { carried }: Player): void {
    const isKnown = this.grasps.some((grasp) => grasp.owner === owner && grasp.flight === null);

    if (carried === null || isKnown) {
      return;
    }

    const { x, z, height, foe } = carried;
    const thing = foe === null ? throwableAt(carried, this.chance) : null;

    this.grasps = [
      ...this.grasps,
      {
        id: this.createId(),
        owner,
        x,
        z,
        height,
        foe,
        thing,
        steps: 0,
        flight: null,
        struck: new Map(),
      },
    ];
  }

  step(field: Field): void {
    this.moveGrasps(field);
    this.moveCollapses(field);
    this.moveFlung(field);
  }

  private moveGrasps(field: Field): void {
    const held: HeldGrasp[] = [];

    for (const before of this.grasps) {
      const foe = field.readFoes().find(({ id }) => id === before.foe);

      if (before.foe !== null && foe === undefined) {
        continue;
      }

      const moved = stepGrasp(before, field.findOwner(before.owner), foe);

      if (moved === null) {
        this.release(before, foe, field);

        continue;
      }

      this.weigh(moved, foe, field);

      const { grasp, strike } = passGrasp(before, moved, field.readFoes());

      if (strike !== null) {
        field.land(grasp.owner, strike);
      }

      if (!hasLanded(grasp)) {
        held.push(grasp);
      }
    }

    this.grasps = held;
  }

  /** Whoever nobody holds falls alone, but never into the water or inside a wall. */
  private release({ x, z, height }: HeldGrasp, foe: Foe | undefined, field: Field): void {
    if (foe !== undefined && isEnemy(foe)) {
      field.readCrowd().float(foe.id, { ...roomNear({ x, z }, feetOf(foe)), height });
    }
  }

  /** Who floats is weaker, and holding them gives power. */
  private weigh(grasp: HeldGrasp, foe: Foe | undefined, field: Field): void {
    if (foe === undefined) {
      return;
    }

    field.readCrowd().float(foe.id, grasp);
    field.readCrowd().weaken([foe.id], weakStepsOf(foe));

    if (grasp.flight === null && grasp.steps % GRAVITY.stepsPerPower === 0) {
      field.gather(grasp.owner, { power: 1, before: grasp.steps / GRAVITY.stepsPerPower - 1 });
    }
  }

  private moveCollapses(field: Field): void {
    const open: OpenCollapse[] = [];

    for (const before of this.collapses) {
      const action = field.findOwner(before.owner)?.action ?? null;
      const collapse = stepCollapse(before, action);

      if (collapse === null) {
        continue;
      }

      const foes = new Map(field.readFoes().map((foe) => [foe.id, foe]));

      for (const { foe, ...spot } of spotsOf(collapse)) {
        field.readCrowd().float(foe, spot);
        field.readCrowd().weaken([foe], weakStepsOf(foes.get(foe)));
      }

      const strike = landCrush(collapse, field.readFoes());

      if (strike === null) {
        open.push(collapse);

        continue;
      }

      field.land(collapse.owner, strike);
    }

    this.collapses = open;
  }

  private moveFlung(field: Field): void {
    const flying: Flung[] = [];

    for (const before of this.flung) {
      const foe = field.readFoes().find(({ id }) => id === before.foe);
      const flung = stepFlung(before, foe);
      const crash = flung === null || foe === undefined ? null : crashOf(foe);

      if (crash !== null) {
        field.land(before.owner, crash);
      }

      if (flung !== null && crash === null) {
        flying.push(flung);
      }
    }

    this.flung = flying;
  }
}
