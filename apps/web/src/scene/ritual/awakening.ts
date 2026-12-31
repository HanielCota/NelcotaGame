import { altarOf, createChance, type GroundPoint, landOf, type Phase, RITUAL } from "@nelcota/game";
import { Group, MathUtils } from "three";

import { shakeLeaves } from "../drawing/motion/wind";
import { BURSTS } from "../effects/burst-kinds";
import type { Burst } from "../effects/bursts";
import { createRootLight, type RootLight } from "./root-light";

/** Its drawings are ready before the first match. */
const FIRST_PHASE = 1;

/** The light leaves the sun after its flash, and then the great tree answers. */
const LEAVES_AT = 0.35;
const TREE_WAKES_AT = 1.5;
const SECONDS_PER_LEAVES = 0.06;
const LEAVES_REACH = 7;
const SECONDS_PER_SHAKE = 0.22;
const SHAKE = 0.42;

/** Leaves swing this many times farther than with the wind. */
const TREMBLE = 3.2;

export interface Tellers {
  readonly throwBurst: (burst: Burst, place: GroundPoint, height: number) => void;
  /** Shakes the camera of this page. */
  readonly shake: (strength: number) => void;
}

/** How much the great tree trembles at this moment. */
export function trembleAt(wakingSeconds: number | null): number {
  if (wakingSeconds === null) {
    return 0;
  }

  const end = RITUAL.wakingSeconds;

  return (
    MathUtils.smoothstep(wakingSeconds, TREE_WAKES_AT, TREE_WAKES_AT + 0.4) *
    (1 - MathUtils.smoothstep(wakingSeconds, end, end + 0.6))
  );
}

/** Between the full sun and the last boss: the light runs to the great tree, which shakes and loses leaves. */
export class Awakening {
  readonly object = new Group();
  private readonly ways = new Map<number, RootLight>();
  private readonly chance = createChance(3);
  private readonly tellers: Tellers;
  private sinceLeaves = 0;
  private sinceShake = 0;

  constructor(tellers: Tellers) {
    this.tellers = tellers;
    this.wayOf(FIRST_PHASE);
  }

  show(phase: Phase, wakingSeconds: number | null, seconds: number): void {
    const { lastPerch } = landOf(phase);
    const tremble = trembleAt(wakingSeconds);
    const isRunning =
      wakingSeconds !== null &&
      wakingSeconds > LEAVES_AT &&
      wakingSeconds < RITUAL.wakingSeconds + 1;

    this.wayOf(phase).show(seconds, isRunning);
    shakeLeaves(lastPerch, tremble * TREMBLE);

    if (tremble > 0) {
      this.dropLeaves(lastPerch, seconds);
    }
  }

  private wayOf(phase: Phase): RootLight {
    const { middle, lastPerch } = landOf(phase);
    const known = this.ways.get(middle.x);

    if (known !== undefined) {
      return known;
    }

    const way = createRootLight(altarOf(phase), lastPerch, 9);

    this.ways.set(middle.x, way);
    this.object.add(way.object);

    return way;
  }

  private dropLeaves(tree: GroundPoint & { readonly height: number }, seconds: number): void {
    this.sinceLeaves += seconds;
    this.sinceShake += seconds;

    if (this.sinceShake >= SECONDS_PER_SHAKE) {
      this.sinceShake = 0;
      this.tellers.shake(SHAKE);
    }

    if (this.sinceLeaves < SECONDS_PER_LEAVES) {
      return;
    }

    const turn = this.chance() * Math.PI * 2;
    const reach = Math.sqrt(this.chance()) * LEAVES_REACH;

    this.sinceLeaves = 0;
    this.tellers.throwBurst(
      BURSTS.goldenLeaves,
      { x: tree.x + Math.sin(turn) * reach, z: tree.z + Math.abs(Math.cos(turn)) * reach },
      tree.height * MathUtils.lerp(0.25, 0.95, this.chance()),
    );
  }
}
