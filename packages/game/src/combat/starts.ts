import type { Command } from "../players/command";
import type { HeroKind } from "../players/hero";
import { hasFullPower, type Player } from "../players/player";
import { isAbleTo } from "../players/vitals/ailments";
import { hasStaminaFor, spendStamina } from "../players/vitals/stamina";
import { stepsIn } from "../time";
import { canCut, canSwing } from "./action";
import { aimDash, aimGuard, aimPlace, aimSkill, headingTowards } from "./aiming/aim";
import { AXE_MOVES } from "./axe/axe-starts";
import { BONFIRE_MOVES } from "./bonfire/bonfire-starts";
import { ICE_MOVES } from "./bow/ice-starts";
import { ECLIPSE_MOVES } from "./eclipse/eclipse-starts";
import { ENGRAVING_MOVES } from "./engraving/engraving-starts";
import type { Foe } from "./foe";
import { hurryLastCut, LEAF_MOVES } from "./leaves/leaf-starts";
import { type Move, NEXT_IN_COMBO, ROLL } from "./moves";
import { COMBO_SECONDS, type ComboStep, DASH, PARRY, SKY_SWORD, SWINGS, WHIRLWIND } from "./skills";
import { hurryTop, STORM_MOVES } from "./storm/storm-starts";
import { stepIntoSwing } from "./stride";
import { waitSteps } from "./upgrades";

/** Where a swing wants the skin of its target: far enough for the whole blade. */
const BEST_GAP = 1;

const LAST_SWING: ComboStep = 2;

function startSwing(player: Player, command: Command, foes: readonly Foe[]): Player {
  const combo = player.combo.steps > 0 ? player.combo.next : 0;
  const { stride, seconds } = SWINGS[combo];
  const { heading, meters } = stepIntoSwing(player, command, foes, { stride, bestGap: BEST_GAP });

  return {
    ...player,
    heading,
    action: { kind: "swing", steps: 0, combo, meters },
    combo: { next: NEXT_IN_COMBO[combo], steps: stepsIn(seconds + COMBO_SECONDS) },
  };
}

function startWhirlwind(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimSkill(player, command, foes),
    action: { kind: "whirlwind", steps: 0 },
    waits: { ...player.waits, whirlwind: waitSteps(player, "whirlwind", WHIRLWIND.wait) },
  };
}

function startDash(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimDash(player, command, foes),
    action: { kind: "dash", steps: 0, from: { x: player.x, z: player.z } },
    waits: { ...player.waits, dash: waitSteps(player, "dash", DASH.wait) },
    safeSteps: Math.max(player.safeSteps, stepsIn(DASH.landsAt)),
    // The swing that comes right after a dash is already the strongest one.
    combo: { next: LAST_SWING, steps: stepsIn(DASH.seconds + COMBO_SECONDS) },
  };
}

function startSkySword(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = aimPlace(player, command, foes, SKY_SWORD.farthest);

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "skySword", steps: 0, target },
    safeSteps: Math.max(player.safeSteps, stepsIn(SKY_SWORD.seconds)),
    power: 0,
  };
}

function startParry(player: Player, command: Command, foes: readonly Foe[]): Player {
  return {
    ...player,
    heading: aimGuard(player, command, foes),
    action: { kind: "parry", steps: 0 },
    waits: { ...player.waits, parry: waitSteps(player, "parry", PARRY.wait) },
  };
}

/** What the swords do behind each button, in this order when somebody asks for many things at once. */
const SWORD_MOVES: readonly Move[] = [
  ROLL,
  {
    want: "parry",
    isReady: ({ action, waits }) => waits.parry === 0 && canCut(action),
    start: startParry,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startSkySword,
  },
  {
    want: "whirlwind",
    isReady: ({ action, waits }) => waits.whirlwind === 0 && canCut(action),
    start: startWhirlwind,
  },
  {
    want: "dash",
    isReady: ({ action, waits }) => waits.dash === 0 && canCut(action),
    start: startDash,
  },
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startSwing },
];

const MOVES: Record<HeroKind, readonly Move[]> = {
  swordswoman: SWORD_MOVES,
  iceArcher: ICE_MOVES,
  vampireMaid: AXE_MOVES,
  eclipseMage: ECLIPSE_MOVES,
  bonfireMage: BONFIRE_MOVES,
  engraver: ENGRAVING_MOVES,
  leafSwordsman: LEAF_MOVES,
  stormRunner: STORM_MOVES,
};

/** The player at the beginning of what they asked for, or as they were when nothing can start. */
export function startMove(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const command = hurryTop(player, hurryLastCut(player, asked));
  const move = MOVES[player.hero].find(
    ({ want, isReady, isFree = false }) =>
      command.wants.includes(want) &&
      isReady(player) &&
      isAbleTo(player, want) &&
      (isFree || hasStaminaFor(player, want)),
  );

  if (move === undefined) {
    return player;
  }

  const payer = move.isFree === true ? player : spendStamina(player, move.want);

  return move.start(payer, command, foes);
}
