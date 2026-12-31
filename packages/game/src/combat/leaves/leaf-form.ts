import { type GroundPoint, metersBetween, pointAhead } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type Action, FREE, isNow, isPast } from "../action";
import { aimPlace } from "../aiming/aim";
import type { Foe } from "../foe";
import {
  AFTER_IMAGE,
  EMPEROR,
  FINAL_CUT,
  FLASH_STEP,
  GARDEN,
  LEAF_CONTROL,
  LEAF_RELEASE,
  type NobleStep,
  PRIDE,
  REBUILD,
  SENTENCE,
  SUPREME_RELEASE,
  SWORD_ARENA,
} from "./leaf-skills";

/** What his blade is now: itself, leaves, a garden, a circle of swords, or the last sword. */
export const LEAF_STAGES = ["katana", "leaves", "garden", "arena", "emperor"] as const;

export type LeafStage = (typeof LEAF_STAGES)[number];

/** A copy of him, which the enemies go after. */
export interface AfterImage extends GroundPoint {
  readonly heading: number;
  /** Steps until it is gone. */
  readonly steps: number;
}

/** Everything that only the swordsman of the leaves has to remember. */
export interface LeafForm {
  readonly stage: LeafStage;
  /** Steps until the transformation ends. 0 for the two stages that last forever. */
  readonly steps: number;
  /** The next cut, and for how many steps it waits. */
  readonly cut: { readonly next: NobleStep; readonly steps: number };
  /** The fast steps that he may still give, and the steps until the next one comes back. */
  readonly flashes: number;
  readonly flashSteps: number;
  /** Steps since the last wound, up to the one that makes a blow critical. */
  readonly calmSteps: number;
  /** The waits of the buttons in the other one of the first two stages. */
  readonly resting: { readonly whirlwind: number; readonly dash: number };
  /** Steps until a roll leaves something behind again. */
  readonly guardWait: number;
  /** Steps in which nothing gets to him. */
  readonly guardSteps: number;
  /** Steps until the leaves stop another thing that flies to him. */
  readonly deflectWait: number;
  readonly image: AfterImage | null;
  /** The middle of the circle of swords, from when it opens to the end of the transformation. */
  readonly arena: GroundPoint | null;
}

export const KATANA_FORM: LeafForm = {
  stage: "katana",
  steps: 0,
  cut: { next: 0, steps: 0 },
  flashes: FLASH_STEP.charges,
  flashSteps: 0,
  calmSteps: 0,
  resting: { whirlwind: 0, dash: 0 },
  guardWait: 0,
  guardSteps: 0,
  deflectWait: 0,
  image: null,
  arena: null,
};

const CALMEST_STEPS = stepsIn(PRIDE.criticalAfter);

/** After these the time does not end the transformation: they end it, or change it. */
const LAST_MOVES: ReadonlySet<Action["kind"]> = new Set(["swordArena", "sentence", "emperorRise"]);

type Formed = Pick<Player, "form">;

export function stageOf({ form }: Formed): LeafStage | null {
  return form?.stage ?? null;
}

export function isTransformed({ form }: Formed): boolean {
  return form !== null && form.stage !== "katana" && form.stage !== "leaves";
}

/** If nobody hurt him for this long. */
export function isCalm({ form }: Formed, seconds: number): boolean {
  return form !== null && form.calmSteps >= stepsIn(seconds);
}

/** How fast he walks, compared with everybody. */
export function formPace(player: Formed): number {
  return isTransformed(player) ? GARDEN.speedShare : 1;
}

function down(steps: number): number {
  return Math.max(steps - 1, 0);
}

function stepImage(image: AfterImage | null): AfterImage | null {
  return image === null || image.steps <= 1 ? null : { ...image, steps: image.steps - 1 };
}

function stepFlashes({ flashes, flashSteps }: LeafForm): Pick<LeafForm, "flashes" | "flashSteps"> {
  if (flashes === FLASH_STEP.charges) {
    return { flashes, flashSteps: 0 };
  }

  if (flashSteps > 1) {
    return { flashes, flashSteps: flashSteps - 1 };
  }

  const more = flashes + 1;

  return {
    flashes: more,
    flashSteps: more < FLASH_STEP.charges ? stepsIn(FLASH_STEP.secondsPerCharge) : 0,
  };
}

/** Every clock of his, one step later. */
function tick(form: LeafForm): LeafForm {
  return {
    ...form,
    ...stepFlashes(form),
    steps: down(form.steps),
    cut: { ...form.cut, steps: down(form.cut.steps) },
    calmSteps: Math.min(form.calmSteps + 1, CALMEST_STEPS),
    resting: { whirlwind: down(form.resting.whirlwind), dash: down(form.resting.dash) },
    guardWait: down(form.guardWait),
    guardSteps: down(form.guardSteps),
    deflectWait: down(form.deflectWait),
    image: stepImage(form.image),
  };
}

/** The katana is in its place again, and the energy starts from nothing. */
function endTransformation(player: Player, form: LeafForm): Player {
  const { calmSteps, image } = form;

  return {
    ...player,
    power: 0,
    waits: { ...player.waits, whirlwind: 0, dash: 0, parry: 0 },
    form: { ...KATANA_FORM, calmSteps, image },
  };
}

/** Each of the first two stages keeps the waits of its own skills. */
function swapStage(player: Player, form: LeafForm, stage: "katana" | "leaves"): Player {
  const { whirlwind, dash } = player.waits;

  return {
    ...player,
    waits: { ...player.waits, ...form.resting },
    form: { ...form, stage, resting: { whirlwind, dash } },
  };
}

function openGarden(player: Player, form: LeafForm): Player {
  return {
    ...player,
    waits: { ...player.waits, whirlwind: 0, dash: 0, parry: 0 },
    form: { ...form, stage: "garden", steps: stepsIn(GARDEN.lasts), guardWait: 0 },
  };
}

function openArena(player: Player, form: LeafForm): Player {
  const { x, z } = player;

  return {
    ...player,
    waits: { ...player.waits, whirlwind: 0, dash: 0, parry: 0 },
    form: {
      ...form,
      stage: "arena",
      steps: Math.max(form.steps, stepsIn(SWORD_ARENA.leastSeconds)),
      arena: { x, z },
    },
  };
}

/** Nothing holds who turns into the last sword. */
function becomeEmperor(player: Player, form: LeafForm): Player {
  return {
    ...player,
    ailment: null,
    form: { ...form, stage: "emperor", steps: stepsIn(EMPEROR.lasts), arena: null },
  };
}

/** When each move changes what his blade is, and to what. */
const CHANGES: Readonly<
  Partial<
    Record<Action["kind"], { at: number; change: (player: Player, form: LeafForm) => Player }>
  >
> = {
  leafRelease: {
    at: LEAF_RELEASE.changesAt,
    change: (player, form) => swapStage(player, form, "leaves"),
  },
  leafRebuild: {
    at: REBUILD.changesAt,
    change: (player, form) => swapStage(player, form, "katana"),
  },
  supremeRelease: { at: SUPREME_RELEASE.opensAt, change: openGarden },
  swordArena: { at: SWORD_ARENA.opensAt, change: openArena },
  emperorRise: { at: EMPEROR.opensAt, change: becomeEmperor },
  sentence: { at: SENTENCE.endsAt, change: endTransformation },
  finalCut: { at: FINAL_CUT.endsAt, change: endTransformation },
};

/** The stage that his move opens in this step. */
function changeStage(player: Player, form: LeafForm): Player {
  const { action } = player;
  const next = CHANGES[action.kind];

  return action.kind !== "free" && next !== undefined && isNow(action, next.at)
    ? next.change(player, form)
    : player;
}

/** The leaves glide to where he points, and stay close enough for him to command them. */
function followPointer(
  player: Player,
  action: Extract<Action, { kind: "leafControl" }>,
  command: Command,
  foes: readonly Foe[],
): Player {
  const isTired = !action.isStorm && player.stamina <= 0;

  if (isTired || (!isTransformed(player) && action.isStorm)) {
    return { ...player, action: FREE };
  }

  const wanted = aimPlace(player, command, foes, LEAF_CONTROL.farthest);
  const away = metersBetween(action.target, wanted);
  const meters = Math.min(LEAF_CONTROL.metersPerSecond * STEP_SECONDS, away);
  const heading = Math.atan2(wanted.x - action.target.x, wanted.z - action.target.z);
  const target = pointAhead(action.target, heading, meters);

  return {
    ...player,
    action: { ...action, target },
    stamina: action.isStorm
      ? player.stamina
      : Math.max(player.stamina - LEAF_CONTROL.staminaPerSecond * STEP_SECONDS, 0),
    windedSteps: action.isStorm ? player.windedSteps : Math.max(player.windedSteps, 2),
  };
}

/** The garden closes by itself. The last sword does not: it falls, and that is what ends it. */
function isOver({ action }: Player, { stage, steps }: LeafForm): boolean {
  return (stage === "garden" || stage === "arena") && steps === 0 && !LAST_MOVES.has(action.kind);
}

/** One step of what only he has. Everybody else stays as they are. */
export function stepForm(player: Player, command: Command, foes: readonly Foe[]): Player {
  if (player.form === null) {
    return player;
  }

  const form = tick(player.form);
  const { action } = player;

  if (action.kind === "fallen") {
    return isTransformed(player) ? endTransformation(player, form) : { ...player, form };
  }

  if (isOver(player, form)) {
    return endTransformation(player, form);
  }

  if (action.kind === "leafControl") {
    return followPointer({ ...player, form }, action, command, foes);
  }

  return changeStage({ ...player, form }, form);
}

/** Who waited too long to choose cuts to where he looks. */
export function mustCut({ form, action }: Pick<Player, "form" | "action">): boolean {
  const isRising = action.kind === "emperorRise" && !isPast(action, EMPEROR.restsAt);

  return form?.stage === "emperor" && form.steps === 0 && !isRising;
}

/** Who the enemies see in the place of him, or null. */
export function baitOf({ form }: Formed): GroundPoint | null {
  return form?.image ?? null;
}

export const NEW_IMAGE_STEPS = stepsIn(AFTER_IMAGE.lasts);

/** Where the swords of the arena stand. */
export function arenaSwords(middle: GroundPoint): GroundPoint[] {
  return Array.from({ length: SWORD_ARENA.swords }, (_, sword) =>
    pointAhead(middle, (sword / SWORD_ARENA.swords) * Math.PI * 2, SWORD_ARENA.radius),
  );
}
