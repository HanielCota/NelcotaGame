import type { GroundPoint } from "../../../geometry/shapes";
import type { Player } from "../../../players/player";
import { isNow } from "../../action";
import type { Field } from "../../called/field";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import {
  BOMB_THROW,
  BUTTERFLY_CALL,
  CLONE_CALL,
  DETONATION,
  OCEAN_CALL,
  WHITE_BURIAL,
} from "../paper-skills";
import {
  addBomb,
  detonateBombs,
  landBomb,
  lightBombs,
  PAPER_BOMB,
  type PaperBomb,
  stepBomb,
  stickBomb,
} from "./bombs";
import { type Butterfly, landButterfly, spreadButterflies, stepButterfly } from "./butterflies";
import { landClone, PAPER_CLONE, type PaperClone, spreadClones, stepClone } from "./clones";
import { COCOON, type Cocoon, isClosing, landCocoon, stepCocoon } from "./cocoon";
import {
  isClosingOcean,
  landOcean,
  PAPER_OCEAN,
  type PaperOcean,
  sinkingIn,
  stepOcean,
} from "./ocean";

/** Who is closest to where he points comes first. */
function preysNear(
  target: GroundPoint,
  from: GroundPoint,
  sight: number,
  foes: readonly Foe[],
): Foe[] {
  return foes
    .filter((foe) => gapTo(from, foe) <= sight)
    .toSorted((one, other) => gapTo(target, one) - gapTo(target, other));
}

/** Everything of paper that left the hands of somebody, and goes on without them. */
export class Sheets {
  butterflies: readonly Butterfly[] = [];
  cocoons: readonly Cocoon[] = [];
  clones: readonly PaperClone[] = [];
  bombs: readonly PaperBomb[] = [];
  oceans: readonly PaperOcean[] = [];
  private readonly createId: () => string;

  constructor(createId: () => string) {
    this.createId = createId;
  }

  /** What leaves the hands of somebody in this step of their action. */
  call(owner: string, player: Player, foes: readonly Foe[]): void {
    this.callHunters(owner, player, foes);
    this.callTraps(owner, player);
  }

  /** What goes after somebody by itself. */
  private callHunters(owner: string, player: Player, foes: readonly Foe[]): void {
    const { action } = player;

    if (action.kind === "butterflyCall" && isNow(action, BUTTERFLY_CALL.callsAt)) {
      const { butterflies: amount, sight } = BUTTERFLY_CALL;
      const preys = preysNear(action.target, player, sight, foes);

      this.free(owner, player, { amount, isOrigami: false, preys });
    }

    if (action.kind === "cloneCall" && isNow(action, CLONE_CALL.callsAt)) {
      const preys = preysNear(action.target, player, PAPER_CLONE.sight, foes);

      this.clones = [...this.clones, ...this.name(spreadClones(owner, player, preys))];
    }
  }

  /** What stays in one place, or on one body. */
  private callTraps(owner: string, player: Player): void {
    const { action, x, z } = player;

    if (action.kind === "whiteBurial" && isNow(action, WHITE_BURIAL.callsAt)) {
      const { foe, target } = action;
      const cocoon = { id: this.createId(), owner, foe, x: target.x, z: target.z, steps: 0 };

      this.cocoons = [...this.cocoons, cocoon];
    }

    if (action.kind === "bombThrow" && isNow(action, BOMB_THROW.throwsAt)) {
      const bomb = { id: this.createId(), ...stickBomb(owner, player, action) };

      this.bombs = addBomb(this.bombs, bomb);
    }

    if (action.kind === "detonation" && isNow(action, DETONATION.burstsAt)) {
      this.bombs = detonateBombs(this.bombs, owner);
    }

    if (action.kind === "oceanCall" && isNow(action, OCEAN_CALL.opensAt)) {
      this.oceans = [...this.oceans, { id: this.createId(), owner, x, z, steps: 0 }];
    }
  }

  /** The butterflies that a wound sets free, each one after who is closest. */
  shed(owner: string, from: GroundPoint, amount: number, foes: readonly Foe[]): void {
    const preys = preysNear(from, from, BUTTERFLY_CALL.sight, foes);

    this.free(owner, from, { amount, isOrigami: true, preys });
  }

  step(field: Field): void {
    this.butterflies = this.move(this.butterflies, stepButterfly, field);
    this.blowUp(this.butterflies, landButterfly, field);
    this.moveCocoons(field);
    this.clones = this.move(this.clones, stepClone, field);
    this.blowUp(this.clones, landClone, field);
    this.moveOceans(field);
    this.bombs = this.move(this.bombs, stepBomb, field);
    this.blowUp(this.bombs, landBomb, field);
  }

  private name<Sheet>(sheets: readonly Sheet[]): (Sheet & { readonly id: string })[] {
    return sheets.map((sheet) => ({ ...sheet, id: this.createId() }));
  }

  private free(
    owner: string,
    from: GroundPoint,
    more: Parameters<typeof spreadButterflies>[2],
  ): void {
    const born = spreadButterflies(owner, from, more).map((one) => ({
      ...one,
      steps: 0,
      fuse: null,
    }));

    this.butterflies = [...this.butterflies, ...this.name(born)];
  }

  private move<Sheet>(
    sheets: readonly Sheet[],
    step: (sheet: Sheet, foes: readonly Foe[]) => Sheet | null,
    field: Field,
  ): readonly Sheet[] {
    // Most matches have nobody with paper, and this runs in every step.
    if (sheets.length === 0) {
      return sheets;
    }

    const foes = field.readFoes();

    return sheets.map((sheet) => step(sheet, foes)).filter((sheet) => sheet !== null);
  }

  /** Each explosion lights the bombs of the same person that are close to it. */
  private blowUp<Sheet extends { readonly owner: string }>(
    sheets: readonly Sheet[],
    land: (sheet: Sheet, foes: readonly Foe[]) => Strike | null,
    field: Field,
    chainMeters: number = PAPER_BOMB.chainMeters,
  ): void {
    for (const sheet of sheets) {
      const strike = land(sheet, field.readFoes());

      if (strike !== null) {
        field.land(sheet.owner, strike);
        this.bombs = lightBombs(this.bombs, sheet.owner, strike, chainMeters);
      }
    }
  }

  private moveCocoons(field: Field): void {
    this.cocoons = this.move(this.cocoons, stepCocoon, field);

    for (const { foe } of this.cocoons.filter(isClosing)) {
      if (foe !== null) {
        field.readCrowd().wrap(foe, COCOON.holdsFor);
      }
    }

    this.blowUp(this.cocoons, landCocoon, field);
  }

  private moveOceans(field: Field): void {
    this.oceans = this.oceans.map(stepOcean).filter((ocean) => ocean !== null);

    for (const ocean of this.oceans) {
      field.readCrowd().sink(sinkingIn(ocean, field.readFoes()));
    }

    // The small ones are everywhere, and would light every sheet that he still wants to keep.
    this.blowUp(
      this.oceans.filter((ocean) => !isClosingOcean(ocean)),
      landOcean,
      field,
      0,
    );
    this.blowUp(this.oceans.filter(isClosingOcean), landOcean, field, PAPER_OCEAN.reach);
  }
}
