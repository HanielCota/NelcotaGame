import { isEnemy } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import type { Player } from "../../../players/player";
import { stepsIn } from "../../../time";
import { isNow } from "../../action";
import type { Field } from "../../called/field";
import type { Foe } from "../../foe";
import { GRAVITY, LEVITATION } from "../gravity-skills";
import {
  floatingAround,
  isCollapsing,
  landCrush,
  type OpenCollapse,
  spotsOf,
  stepCollapse,
} from "./collapse";
import { graspFor, hasLanded, type HeldGrasp, landGrasp, stepGrasp } from "./levitation-grasp";
import { crashOf, type Flung, flungBy, stepFlung } from "./repulsion";

/** The step that comes takes one away before the enemy moves, and the blows of the next one still count. */
const WEAK_STEPS = 2;

function feetOfHeld(foes: readonly Foe[], id: string | null): number | undefined {
  const foe = foes.find((one) => one.id === id);

  return foe !== undefined && isEnemy(foe) ? feetOf(foe) : undefined;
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
    const { action, x, z } = player;

    if (action.kind === "levitation" && isNow(action, LEVITATION.liftsAt)) {
      const taken = this.grasps.map(({ foe }) => foe);
      const held = graspFor(action, player, foes, { taken, chance: this.chance });

      this.grasps = [
        ...this.grasps,
        { id: this.createId(), owner, steps: 0, height: 0, flight: null, ...held },
      ];
    }

    if (isCollapsing(player)) {
      const floating = floatingAround(player, foes);

      this.collapses = [
        ...this.collapses,
        { id: this.createId(), owner, x, z, steps: 0, floating, crash: null },
      ];
    }

    this.flung = [...this.flung, ...flungBy(owner, player, foes)];
  }

  step(field: Field): void {
    this.moveGrasps(field);
    this.moveCollapses(field);
    this.moveFlung(field);
  }

  private moveGrasps(field: Field): void {
    const held: HeldGrasp[] = [];

    for (const before of this.grasps) {
      const foes = field.readFoes();
      const isGone = before.foe !== null && !foes.some(({ id }) => id === before.foe);
      const action = field.findOwner(before.owner)?.action ?? null;
      const grasp = isGone ? null : stepGrasp(before, action, feetOfHeld(foes, before.foe));

      if (grasp === null) {
        continue;
      }

      this.weigh(grasp, field);

      const strike = landGrasp(grasp, action, field.readFoes());

      if (strike !== null) {
        field.land(grasp.owner, strike);
      }

      if (!hasLanded(grasp)) {
        held.push(grasp);
      }
    }

    this.grasps = held;
  }

  /** Who floats is weaker, and holding them gives power. A boss does not float, and is weak too. */
  private weigh(grasp: HeldGrasp, field: Field): void {
    const { foe, owner, steps, flight } = grasp;
    const action = field.findOwner(owner)?.action;

    if (foe !== null) {
      field.readCrowd().float(foe, grasp);
      field.readCrowd().weaken([foe], WEAK_STEPS);
    }

    if (foe === null && action?.kind === "levitation" && action.foe !== null) {
      field.readCrowd().weaken([action.foe], stepsIn(GRAVITY.bossWeakSeconds));
    }

    if (foe !== null && flight === null && steps % GRAVITY.stepsPerPower === 0) {
      field.gather(owner, { power: 1, before: steps / GRAVITY.stepsPerPower - 1 });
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

      for (const { foe, ...spot } of spotsOf(collapse)) {
        field.readCrowd().float(foe, spot);
      }

      const names = collapse.floating.map(({ foe }) => foe);

      field.readCrowd().weaken(names, WEAK_STEPS);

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
