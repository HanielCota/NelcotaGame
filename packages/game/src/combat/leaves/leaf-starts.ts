import { clamp } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { coverPlayer } from "../../players/vitals/barrier";
import { stepsIn } from "../../time";
import { type ActiveAction, canCut, canSwing } from "../action";
import { aimFoe, aimPlace, aimShot, aimSkill, headingTowards } from "../aiming/aim";
import type { Foe } from "../foe";
import { type Move, ROLL } from "../moves";
import { COMBO_SECONDS } from "../skills";
import { stepIntoSwing } from "../stride";
import { type UpgradedMove, waitSteps } from "../upgrades";
import type { LeafShot } from "./leaf-action";
import {
  arenaSwords,
  isCalm,
  isTransformed,
  type LeafForm,
  type LeafStage,
  mustCut,
  NEW_IMAGE_STEPS,
  stageOf,
} from "./leaf-form";
import {
  AFTER_IMAGE,
  CELESTIAL_BLAST,
  CONJURED_SWORD,
  CRUCIFIXION,
  EXECUTION,
  EXTERMINATION,
  FLASH_STEP,
  FORM_WAIT,
  GARDEN,
  IMPERIAL_GUARD,
  LIGHT_PRISON,
  NOBLE_CUTS,
  type NobleStep,
  PRIDE,
  SENTENCE,
  SPIRIT_DANCE,
  SPIRIT_WALL,
  SUPREME_RELEASE,
  WHITE_RAY,
} from "./leaf-skills";

/** Where a cut wants the skin of its target. The katana is long. */
const BEST_GAP = 1.2;

const NEXT_CUT: Record<NobleStep, NobleStep> = { 0: 1, 1: 2, 2: 3, 3: 0 };

/** He dances at least this far, and not to the sword that is already beside him. */
const LEAST_DANCE = 2;

/** Far enough to point at any sword of the arena. */
const DANCE_SIGHT = 40;

type Start = Move["start"];

/** What each one throws when there is no blade in his hand. */
const SHOTS: Readonly<Record<"leaves" | "garden" | "arena", LeafShot>> = {
  leaves: "leafWave",
  garden: "seaWave",
  arena: "floatingBlade",
};

function withForm(player: Player, change: (form: LeafForm) => Partial<LeafForm>): Player {
  const { form } = player;

  return form === null ? player : { ...player, form: { ...form, ...change(form) } };
}

/** In the garden every wait is half of the usual one. */
function leafWait(player: Player, move: UpgradedMove, seconds: number): number {
  return waitSteps(player, move, seconds * (isTransformed(player) ? GARDEN.waitShare : 1));
}

function isQuick(player: Player): boolean {
  return isCalm(player, PRIDE.quickAfter);
}

/** A skill that falls on a place, and what it takes to be ready again. */
function onPlace(
  kind: "lightPrison" | "celestialBlast" | "extermination" | "crucifixion",
  { farthest, wait }: { farthest: number; wait: number },
): Start {
  return (player, command, foes) => {
    const target = aimPlace(player, command, foes, farthest);

    return {
      ...player,
      heading: headingTowards(player, target) ?? player.heading,
      action: { kind, steps: 0, target },
      waits: { ...player.waits, dash: leafWait(player, "dash", wait) },
    };
  };
}

function startCut(player: Player, command: Command, foes: readonly Foe[]): Player {
  const cut = player.form?.cut;
  const combo = cut !== undefined && cut.steps > 0 ? cut.next : 0;
  const { stride, seconds } = NOBLE_CUTS[combo];
  const { heading, meters } = stepIntoSwing(player, command, foes, { stride, bestGap: BEST_GAP });

  return withForm(
    {
      ...player,
      heading,
      action: { kind: "nobleCut", steps: 0, combo, meters, isQuick: isQuick(player) },
    },
    () => ({ cut: { next: NEXT_CUT[combo], steps: stepsIn(seconds + COMBO_SECONDS) } }),
  );
}

function startVolley(shot: LeafShot): Start {
  return (player, command, foes) => ({
    ...player,
    heading: aimShot(player, command, foes),
    action: { kind: "leafVolley", steps: 0, shot, isQuick: isQuick(player) },
  });
}

function startRay(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "whiteRay", steps: 0 },
    waits: { ...player.waits, whirlwind: leafWait(player, "whirlwind", WHITE_RAY.wait) },
  };
}

function startConjured(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "conjuredCut", steps: 0 },
    waits: { ...player.waits, whirlwind: leafWait(player, "whirlwind", CONJURED_SWORD.wait) },
  };
}

/** The leaves leave from around him. */
function startControl(player: Player, command: Command, foes: readonly Foe[]): Player {
  const isStorm = isTransformed(player);
  const { x, z } = player;

  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "leafControl", steps: 0, target: { x, z }, isStorm },
  };
}

/** Nothing gets to him while he is faster than the eye. */
function leapTo(
  player: Player,
  heading: number,
  action: Extract<ActiveAction, { kind: "flashStep" | "spiritDance" | "execution" }>,
  arrivesAt: number,
): Player {
  return {
    ...player,
    heading,
    action,
    safeSteps: Math.max(player.safeSteps, stepsIn(arrivesAt)),
  };
}

/** To where he points, and never farther than one step goes. Without a pointer, to where he walks. */
function startFlash(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { x, z, form, waits } = player;
  const heading = aimSkill(player, command, foes);
  const away = command.target === null ? FLASH_STEP.meters : metersBetween(player, command.target);
  const meters = clamp(away, FLASH_STEP.leastMeters, FLASH_STEP.meters);
  const recharge = leafWait(player, "parry", FLASH_STEP.secondsPerCharge);
  const left = Math.max((form?.flashes ?? 1) - 1, 0);
  const flashSteps = form === null || form.flashSteps === 0 ? recharge : form.flashSteps;
  const gone = leapTo(
    player,
    heading,
    { kind: "flashStep", steps: 0, from: { x, z }, meters },
    FLASH_STEP.arrivesAt,
  );

  return withForm(
    // The button only waits when no step is left.
    { ...gone, waits: { ...waits, parry: left === 0 ? flashSteps : 0 } },
    () => ({ flashes: left, flashSteps }),
  );
}

/** Behind who he points at. With nobody there, it is only a fast step. */
function startExecution(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { x, z, waits } = player;
  const foe = aimFoe(player, command, foes, EXECUTION.farthest);
  const wait = leafWait(player, "parry", EXECUTION.wait);
  const ready = { ...player, waits: { ...waits, parry: wait } };

  if (foe === undefined) {
    const heading = aimSkill(player, command, foes);
    const { meters } = FLASH_STEP;

    return leapTo(
      ready,
      heading,
      { kind: "flashStep", steps: 0, from: { x, z }, meters },
      FLASH_STEP.arrivesAt,
    );
  }

  const meters = metersBetween(player, foe) + foe.radius + EXECUTION.beyond;

  return leapTo(
    ready,
    headingTo(player, foe),
    { kind: "execution", steps: 0, from: { x, z }, meters, foe: foe.id },
    EXECUTION.arrivesAt,
  );
}

/** The sword of the arena that is closest to where he points, and not beside him. */
function nextSword(player: Player, command: Command, foes: readonly Foe[]): GroundPoint {
  const { x, z, form } = player;
  const pointed = aimPlace(player, command, foes, DANCE_SIGHT);
  const swords = arenaSwords(form?.arena ?? { x, z })
    .filter((sword) => metersBetween(player, sword) > LEAST_DANCE)
    .toSorted((one, other) => metersBetween(pointed, one) - metersBetween(pointed, other));

  return swords[0] ?? { x, z };
}

function startDance(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { x, z, waits } = player;
  const sword = nextSword(player, command, foes);

  return leapTo(
    { ...player, waits: { ...waits, parry: leafWait(player, "parry", SPIRIT_DANCE.wait) } },
    headingTowards(player, sword) ?? player.heading,
    { kind: "spiritDance", steps: 0, from: { x, z }, meters: metersBetween(player, sword) },
    SPIRIT_DANCE.arrivesAt,
  );
}

/** What changes his stage, and spends no energy. */
function changing(kind: "leafRelease" | "leafRebuild" | "swordArena"): Start {
  return (player) => ({
    ...player,
    action: { kind, steps: 0 },
    waits: { ...player.waits, form: stepsIn(FORM_WAIT) },
  });
}

/** Nobody hurts who is turning into something else. The energy only goes away when it is over. */
function startSupreme(player: Player): Player {
  return {
    ...player,
    action: { kind: "supremeRelease", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(SUPREME_RELEASE.restsAt)),
  };
}

function startEmperor(player: Player): Player {
  return {
    ...player,
    action: { kind: "emperorRise", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(1)),
  };
}

function startFinalCut(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "finalCut", steps: 0 },
  };
}

function startSentence(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { farthest } = SENTENCE;
  const foe = aimFoe(player, command, foes, farthest);
  const { x, z } = foe ?? aimPlace(player, command, foes, farthest);

  return {
    ...player,
    heading: headingTowards(player, { x, z }) ?? player.heading,
    action: { kind: "sentence", steps: 0, target: { x, z } },
  };
}

/** What a roll leaves behind in each stage, when it is ready again. */
function leaveGuard(before: Player, rolled: Player): Player {
  const { x, z, heading } = before;
  const { form } = rolled;

  if (form === null || form.guardWait > 0 || form.stage === "emperor") {
    return rolled;
  }

  if (form.stage === "katana") {
    return withForm(rolled, () => ({
      image: { x, z, heading, steps: NEW_IMAGE_STEPS },
      guardWait: stepsIn(AFTER_IMAGE.wait),
    }));
  }

  if (form.stage === "leaves") {
    const { holds, lasts, wait } = SPIRIT_WALL;
    const wall = { owner: null, health: holds, steps: stepsIn(lasts) };

    return withForm(coverPlayer(rolled, wall), () => ({ guardWait: stepsIn(wait) }));
  }

  return withForm(rolled, () => ({
    guardSteps: stepsIn(IMPERIAL_GUARD.lasts),
    guardWait: stepsIn(IMPERIAL_GUARD.wait * GARDEN.waitShare),
  }));
}

/** A move that only some of the stages have. */
function inStage(stages: readonly LeafStage[], move: Move): Move {
  return {
    ...move,
    isReady: (player) => {
      const stage = stageOf(player);

      return stage !== null && stages.includes(stage) && move.isReady(player);
    },
  };
}

function skillOf(
  want: "whirlwind" | "dash" | "parry" | "form",
  stages: readonly LeafStage[],
  start: Start,
): Move {
  return inStage(stages, {
    want,
    isReady: ({ action, waits }) => waits[want] === 0 && canCut(action),
    start,
  });
}

function shotOf(stage: keyof typeof SHOTS): Move {
  return inStage([stage], {
    want: "swing",
    isReady: ({ action }) => canSwing(action),
    start: startVolley(SHOTS[stage]),
  });
}

function isControlling({ action }: Player): boolean {
  return action.kind === "leafControl" && canCut(action);
}

/** What he does behind each button, in this order when somebody asks for many things at once. */
export const LEAF_MOVES: readonly Move[] = [
  {
    ...ROLL,
    start: (player, command, foes) => leaveGuard(player, ROLL.start(player, command, foes)),
  },
  inStage(["emperor"], {
    want: "skySword",
    isReady: ({ action }) => canCut(action),
    start: startFinalCut,
  }),
  inStage(["emperor"], {
    want: "swing",
    isReady: ({ action }) => canCut(action),
    start: startFinalCut,
  }),
  inStage(["garden", "arena"], {
    want: "skySword",
    isReady: ({ action }) => canCut(action),
    start: startEmperor,
  }),
  inStage(["katana", "leaves"], {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startSupreme,
  }),
  skillOf("form", ["katana"], changing("leafRelease")),
  skillOf("form", ["leaves"], changing("leafRebuild")),
  skillOf("form", ["garden"], changing("swordArena")),
  skillOf("form", ["arena"], startSentence),
  skillOf("parry", ["katana", "leaves"], startFlash),
  skillOf("parry", ["garden"], startExecution),
  skillOf("parry", ["arena"], startDance),
  {
    want: "whirlwind",
    isFree: true,
    isReady: isControlling,
    start: (player) => ({ ...player, action: { kind: "leafRecall", steps: 0 } }),
  },
  skillOf("whirlwind", ["katana"], startRay),
  skillOf("whirlwind", ["leaves", "garden"], startControl),
  skillOf("whirlwind", ["arena"], startConjured),
  skillOf("dash", ["katana"], onPlace("lightPrison", LIGHT_PRISON)),
  skillOf("dash", ["leaves"], onPlace("celestialBlast", CELESTIAL_BLAST)),
  skillOf("dash", ["garden"], onPlace("extermination", EXTERMINATION)),
  skillOf("dash", ["arena"], onPlace("crucifixion", CRUCIFIXION)),
  inStage(["katana"], {
    want: "swing",
    isReady: ({ action }) => canSwing(action),
    start: startCut,
  }),
  shotOf("leaves"),
  shotOf("garden"),
  shotOf("arena"),
];

/** Who waits too long with the last sword in the air cuts anyway. */
export function hurryLastCut(player: Player, command: Command): Command {
  return mustCut(player) ? { ...command, wants: ["skySword"] } : command;
}
