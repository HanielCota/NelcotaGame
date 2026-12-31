import { EMBER_CLOAK, floorHeightAt, type GroundPoint, type Player } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { atan, float, mix, positionGeometry, smoothstep, step, uniform, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { paintOver } from "../eclipse/eclipse-paint";
import { createGroundDisc, discSpot } from "../eclipse/ground-disc";
import type { StrikeEffect } from "../strikes/strike-effect";
import { FACING_CAMERA } from "../view/camera";
import { BONFIRE } from "./bonfire-paint";

/** Half of the shell around a body, in meters, and how high its middle is. */
const WIDE = 1.5;
const TALL = 1.9;
const MIDDLE = 1.3;

/** Where the shell ends, in shares of the drawing. The flames go past it. */
const RIM = 0.72;

const OPENS_PER_SECOND = 6;
const CLOSES_PER_SECOND = 3.5;
const HIT_FADES_PER_SECOND = 5;

/** The wave that leaves her and covers everybody close to her. */
const WAVE_SECONDS = 0.55;
const PAST_THE_WAVE = 1.06;

/** What a picture tells the shell of one body. */
export class Shell {
  /** From 0 to 1, how much of it is seen. */
  shown = 0;
  /** From 0 to 1, how much of the damage it still takes. */
  strength = 1;
  /** 1 when it has just taken a blow. */
  hit = 0;
  private health = 0;

  follow(barrier: Player["barrier"], seconds: number): void {
    const health = barrier?.health ?? 0;

    this.hit = Math.max(this.hit - HIT_FADES_PER_SECOND * seconds, 0);

    if (health < this.health && this.shown > 0) {
      this.hit = barrier === null ? this.hit : 1;
    }

    this.health = health;

    if (barrier === null) {
      this.shown = Math.max(this.shown - CLOSES_PER_SECOND * seconds, 0);

      return;
    }

    this.shown = Math.min(this.shown + OPENS_PER_SECOND * seconds, 1);
    this.strength = Math.min(health / EMBER_CLOAK.holds, 1);
  }
}

interface ShellLook {
  age: UniformNode<"float", number>;
  shown: UniformNode<"float", number>;
  strength: UniformNode<"float", number>;
  hit: UniformNode<"float", number>;
}

function paintShell({ age, shown, strength, hit }: ShellLook): MeshBasicNodeMaterial {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const torn = brushNoise(
    onCircle(angle)
      .mul(2.6)
      .add(vec2(0, age.mul(-1.6))),
  );
  const width = strength.mul(0.05).add(0.03).add(hit.mul(0.06));
  const flames = far
    .sub(RIM)
    .abs()
    .negate()
    .add(width)
    .add(
      torn
        .sub(0.55)
        .mul(smoothstep(RIM - 0.02, RIM + 0.12, far))
        .mul(0.5),
    );
  const line = ring(far, float(RIM), float(0.016).add(hit.mul(0.02)));
  // Small leaves that go around, as the ones that she has sewn on the cape.
  const turned = angle
    .div(Math.PI * 2)
    .add(age.mul(0.12))
    .mul(14);
  const place = vec2(turned.fract().sub(0.5).mul(0.32), far.sub(RIM - 0.09));
  const leaves = past(float(1).sub(place.x.abs().div(0.1)).sub(place.y.abs().div(0.045)), 0);
  const isGreen = step(1, turned.floor().mod(2));
  const inside = smoothstep(0.1, RIM, far).mul(step(far, RIM));
  const glass = {
    color: mix(paint(BONFIRE.gold), paint(BONFIRE.white), hit),
    opacity: inside
      .mul(inside)
      .mul(0.3)
      .add(hit.mul(0.25).mul(step(far, RIM))),
  };
  const lit = paintOver(
    glass,
    mix(paint(BONFIRE.gold), paint(BONFIRE.cream), past(flames, 0.05)),
    past(flames, 0).mul(0.92),
  );
  const leafy = paintOver(lit, mix(paint(BONFIRE.cream), paint(BONFIRE.leaf), isGreen), leaves);
  const { color, opacity } = paintOver(leafy, paint(BONFIRE.white), line);

  return createGlowPaint({ colorNode: color, opacityNode: opacity.mul(shown) });
}

/** Embers that turn around who is covered. It gets thin as the blows eat it. */
export function createEmberShell(): StrikeEffect {
  const look: ShellLook = {
    age: uniform(0),
    shown: uniform(0),
    strength: uniform(1),
    hit: uniform(0),
  };
  const shell = new Shell();
  const object = new Mesh(new PlaneGeometry(2, 2), paintShell(look));

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return {
    object,
    show(pose, seconds) {
      const { barrier = null } = pose;

      // A barrier that belongs to nobody is a wall of leaves, which has its own drawing.
      shell.follow(barrier === null || barrier.owner === null ? null : barrier, seconds);
      object.visible = shell.shown > 0;
      look.age.value += seconds;
      look.shown.value = shell.shown;
      look.strength.value = shell.strength;
      look.hit.value = shell.hit;

      // It jumps when it opens and when a blow hits it.
      const size = 0.8 + shell.shown * 0.2 + shell.hit * 0.06;

      object.scale.set(WIDE * size, TALL * size, 1);
      object.position.set(pose.x, floorHeightAt(pose) + MIDDLE, pose.z);
    },
  };
}

/** The circle that runs from her feet to the last person that the cloak covers. */
export function createCloakWave(): StrikeEffect {
  const age = uniform(0);
  const spot = discSpot.mul(PAST_THE_WAVE);
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const opened = age.oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.5, 1, age).oneMinus();
  const torn = brushNoise(
    onCircle(angle)
      .mul(5)
      .add(vec2(0, far.mul(3).sub(age.mul(3)))),
  );
  const behind = opened.sub(far);
  const fire = float(0.16).sub(behind).add(torn.sub(0.5).mul(0.3)).mul(step(0, behind));
  const line = ring(far, opened, float(0.014));
  const border = ring(far, float(1), float(0.01)).mul(step(0.2, age));
  const wave = createGroundDisc(
    createGlowPaint({
      colorNode: mix(
        mix(paint(BONFIRE.leaf), paint(BONFIRE.gold), past(fire, 0.1)),
        paint(BONFIRE.white),
        line.max(border),
      ),
      opacityNode: past(fire, 0)
        .mul(0.7)
        .max(line)
        .max(border.mul(0.7))
        .max(step(far, opened).mul(0.16))
        .mul(left),
    }),
    EMBER_CLOAK.reach * PAST_THE_WAVE,
  );
  let from: GroundPoint | null = null;
  let elapsed = WAVE_SECONDS;

  return {
    object: wave.object,
    show(pose, seconds) {
      const { action, actionSeconds } = pose;

      elapsed += seconds;

      if (action.kind === "emberCloak" && actionSeconds >= EMBER_CLOAK.opensAt) {
        elapsed = actionSeconds - EMBER_CLOAK.opensAt;
        from = { x: pose.x, z: pose.z };
      }

      wave.object.visible = from !== null && elapsed < WAVE_SECONDS;
      age.value = Math.min(elapsed / WAVE_SECONDS, 1);

      if (from !== null && wave.object.visible) {
        wave.lay(from);
      }
    },
  };
}
