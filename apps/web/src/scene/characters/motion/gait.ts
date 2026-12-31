import {
  approach,
  DODGE,
  isTransformed,
  RUN_METERS_PER_SECOND,
  SPRINT_METERS_PER_SECOND,
} from "@nelcota/game";
import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  MathUtils,
  type Object3D,
} from "three";

import type { Pose } from "../pose";
import { Gestures } from "./gesture";
import { type Move, moveOf, type PlayedMove } from "./moves";
import { Settle } from "./settle";
import { ShootingLegs } from "./shooting-legs";

/** The last two are only for who may float over the ground. */
const STEADY = ["idle", "guard", "run", "sprint", "hover", "glide"] as const;

type Steady = (typeof STEADY)[number];

/** Speeds at which the feet do not slide. Both animations have the same steps at the same moments. */
const RUN_ANIMATION_SPEED = 7.6;
const SPRINT_ANIMATION_SPEED = 9.1;

/** Faster than this the body only runs. */
const RUN_ALONE = RUN_METERS_PER_SECOND * 0.6;

const STILL_SPEED = 0.1;

/** Standing for this long, they lower the guard. */
const RELAX_SECONDS = 5;

const CHANGE_PER_SECOND = 9;

/** How fast the old pose leaves: quickly into a move, which has to be seen at once, and softly out. */
const SETTLE_INTO_MOVE = 32;
const SETTLE_OUT_OF_MOVE = 15;

/** Two readings of the same moment may differ by this much. */
const SAME_MOMENT = 0.02;

function sharesOf({ speed, form }: Pose, stillSeconds: number): Record<Steady, number> {
  const moving = MathUtils.smoothstep(speed, 0, RUN_ALONE);

  if (isTransformed({ form: form ?? null })) {
    return { idle: 0, guard: 0, run: 0, sprint: 0, hover: 1 - moving, glide: moving };
  }

  const sprint = MathUtils.smoothstep(speed, RUN_METERS_PER_SECOND, SPRINT_METERS_PER_SECOND);
  const idle = MathUtils.smoothstep(stillSeconds, RELAX_SECONDS, RELAX_SECONDS + 1) * (1 - moving);

  return { idle, guard: 1 - moving - idle, run: moving - sprint, sprint, hover: 0, glide: 0 };
}

/** Moves a body: the feet at the pace of the ground, and each move at the moment of its action. */
export class Gait {
  private readonly mixer: AnimationMixer;
  private readonly settle: Settle;
  private readonly legs: ShootingLegs;
  private readonly gestures: Gestures;
  private readonly actions: ReadonlyMap<string, AnimationAction>;
  private readonly moves: readonly Move[];
  private readonly shares: Record<Steady, number> = {
    idle: 1,
    guard: 0,
    run: 0,
    sprint: 0,
    hover: 0,
    glide: 0,
  };
  private last: PlayedMove | null = null;
  private stillSeconds = RELAX_SECONDS + 1;

  constructor(body: Object3D, clips: readonly AnimationClip[], moves: readonly Move[]) {
    this.moves = moves;
    this.mixer = new AnimationMixer(body);
    this.settle = new Settle(body, clips);
    this.actions = new Map(
      clips.map((clip) => [clip.name, this.mixer.clipAction(clip).setEffectiveWeight(0).play()]),
    );

    this.legs = new ShootingLegs(body, this.actionOf("run").getClip());

    for (const move of moves) {
      this.actionOf(move).paused = true; // the match says at which moment each move is
    }

    this.gestures = new Gestures({
      rise: this.actionOf("rise").getClip().duration,
      cheer: this.actionOf("cheer").getClip().duration,
    });
  }

  /** As soon as the body has nothing else to do. */
  cheer(): void {
    this.gestures.cheer();
  }

  update(pose: Pose, seconds: number): void {
    const gesture = this.gestures.follow(pose, seconds);
    const played = moveOf(pose) ?? gesture;
    const isChange =
      played?.move !== this.last?.move ||
      (played?.seconds ?? 0) < (this.last?.seconds ?? 0) - SAME_MOMENT;

    this.settle.animate(() => {
      this.steady(pose, played === null, seconds);
      this.play(played);
      this.pace(this.legs.follow(pose, isChange, seconds), pose);
      this.mixer.update(seconds);
      this.legs.walkAt(this.actionOf("run").time);
    }, isChange);
    this.settle.settle(played === null ? SETTLE_OUT_OF_MOVE : SETTLE_INTO_MOVE, seconds);
    this.last = played;
  }

  private actionOf(name: string): AnimationAction {
    const action = this.actions.get(name);

    if (action === undefined) {
      throw new Error(`The model of the character has no "${name}" animation.`);
    }

    return action;
  }

  private play(played: PlayedMove | null): void {
    for (const move of this.moves) {
      this.actionOf(move).weight = Number(played?.move === move);
    }

    if (played === null) {
      return;
    }

    const action = this.actionOf(played.move);
    const { duration } = action.getClip();
    const pace = played.move === "dodge" ? duration / DODGE.seconds : 1;

    action.time = Math.min(played.seconds * pace, duration);
  }

  private steady(pose: Pose, isFree: boolean, seconds: number): void {
    const isStill = isFree && pose.speed < STILL_SPEED;

    this.stillSeconds = isStill ? this.stillSeconds + seconds : 0;

    const wanted = sharesOf(pose, this.stillSeconds);
    // Out of sight it changes at once, so a move ends in the right one.
    const change = isFree ? approach(CHANGE_PER_SECOND, seconds) : 1;

    for (const name of STEADY) {
      this.shares[name] += (wanted[name] - this.shares[name]) * change;

      const action = this.actions.get(name);

      if (action !== undefined) {
        action.weight = isFree ? this.shares[name] : 0;
      }
    }
  }

  /** The feet of who shoots take shorter steps, and may go backwards. */
  private pace(shooting: number, { speed }: Pose): void {
    const stride = this.shares.sprint / Math.max(this.shares.run + this.shares.sprint, 0.001);
    const steps = speed / MathUtils.lerp(RUN_ANIMATION_SPEED, SPRINT_ANIMATION_SPEED, stride);
    const pace = steps * shooting;

    this.actionOf("run").timeScale = pace;
    this.actionOf("sprint").timeScale = pace; // the same feet on the ground, or mixing them would limp
  }
}
