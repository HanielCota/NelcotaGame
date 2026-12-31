import { type Land, type LandName, landOf, nextPhase, type Phase } from "@nelcota/game";
import { Group } from "three";

import { createBacklands } from "./backlands";
import { createBeach } from "./beach";
import { holdStill } from "./hold-still";

/** Where the match is, for the scenery. */
export interface Setting {
  readonly phase: Phase;
  /** The last boss fell, and everybody rests before the next phase. */
  readonly isResting: boolean;
}

/** Prepares the paints of a land that is not in the scene yet, so its first picture is not slow. */
export type PreparePaints = (land: Group) => Promise<void>;

const MAKERS: Readonly<Record<Exclude<LandName, "meadow">, () => Promise<Group>>> = {
  beach: createBeach,
  backlands: createBacklands,
};

/** After a file did not arrive, how long until somebody asks for it again. */
const RETRY_MS = 5000;

/**
 * The lands of the game, one at a time. The meadow is there from the start, and each of the others
 * is made while everybody rests before it, or when somebody enters a match that is already there.
 */
export class Scenery {
  readonly object = new Group();

  private readonly ready = new Map<LandName, Group>();

  private readonly started = new Set<LandName>();

  constructor(
    meadow: Group,
    private readonly makers = MAKERS,
  ) {
    this.ready.set("meadow", meadow);
    this.object.add(meadow);
  }

  show({ phase, isResting }: Setting, prepare: PreparePaints): void {
    const now = landOf(phase);
    const next = isResting ? nextPhase(phase) : null;

    this.request(now, prepare);

    if (next !== null) {
      this.request(landOf(next), prepare);
    }

    for (const [name, land] of this.ready) {
      land.visible = name === now.name;
    }
  }

  private request({ name }: Land, prepare: PreparePaints): void {
    if (name === "meadow" || this.started.has(name)) {
      return;
    }

    this.started.add(name);
    this.make(name, prepare).catch((error: unknown) => {
      console.error(`The land "${name}" could not be made.`, error);
      setTimeout(() => this.started.delete(name), RETRY_MS);
    });
  }

  private async make(name: Exclude<LandName, "meadow">, prepare: PreparePaints): Promise<void> {
    const land = await this.makers[name]();

    holdStill(land);
    await prepare(land);
    land.visible = false; // the next picture decides
    this.ready.set(name, land);
    this.object.add(land);
  }
}
