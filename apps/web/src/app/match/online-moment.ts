import {
  type Care,
  changeCalled,
  createMatch,
  faceParty,
  type Foe,
  isInReach,
  type MatchEvent,
  type PartySize,
  partySizeOf,
  type Phase,
  readOpenBarks,
  type StrikeKind,
  type Surroundings,
} from "@nelcota/game";
import type { MatchState } from "@nelcota/protocol";

import { ME, type World } from "./shown-match";

/** One state of the server, with everything that the page draws. */
export interface OnlineMoment extends World {
  readonly step: number;
  /** What the others did, and the skills that left the body of who called them. */
  readonly events: readonly MatchEvent[];
  /** What the body of this page did, or what was done to it. */
  readonly ownEvents: readonly MatchEvent[];
}

interface Start {
  readonly phase: Phase;
  readonly party: PartySize;
  readonly surroundings: Surroundings;
}

/** Only the last one, because the phase and the group seldom change. */
let lastStart: Start | null = null;

/** The server says only what changed since the start of a phase, which is the same for each size of group. */
function startOf(phase: Phase, party: PartySize): Surroundings {
  if (lastStart?.phase === phase && lastStart.party === party) {
    return lastStart.surroundings;
  }

  const start = createMatch(phase).readSurroundings();
  const enemies = start.enemies.map((enemy) => faceParty(enemy, party));

  // States share the unchanged bodies, so a later picture cannot edit an earlier one.
  for (const body of [...start.dummies, ...enemies]) {
    Object.freeze(body);
  }

  lastStart = { phase, party, surroundings: { ...start, enemies } };

  return lastStart.surroundings;
}

/** They only depend on the body, whatever happened before. */
const BODY: ReadonlySet<MatchEvent["kind"]> = new Set([
  "started",
  "deflected",
  "hurt",
  "healed",
  "drank",
  "fell",
  "rose",
  "blessed",
  "covered",
  "absorbed",
]);

/** What leaves the body is drawn with the others, in the past. */
const LEAVES_BODY: Record<StrikeKind, boolean> = {
  swing: false,
  spin: false,
  dash: false,
  counter: false,
  finish: false,
  whirlwind: true,
  skySword: true,
  iceArrow: true,
  strongIceArrow: true,
  volleyArrow: true,
  winterArrow: true,
  iceRain: true,
  cleave: false,
  reap: false,
  thrownAxe: true,
  batPounce: false,
  batBite: true,
  nightfall: false,
  bleeding: true,
  astralDart: true,
  strongDart: true,
  darkNova: true,
  lunarSeal: true,
  shardBreak: true,
  lastShard: true,
  abyssFire: true,
  riftPulse: true,
  riftImplosion: true,
  starCrystal: true,
  eclipseBeam: false,
  eclipseBurst: true,
  spark: true,
  strongSpark: true,
  hearth: true,
  flameLane: false,
  lavaMeteor: true,
  lava: true,
  blaze: true,
  paperStar: true,
  butterflyBurst: true,
  origamiBurst: true,
  burialBurst: true,
  sheetDance: false,
  cloneBurst: true,
  bombBurst: true,
  oceanBlast: true,
  oceanEnd: true,
  nobleCut: false,
  nobleFinish: false,
  conjuredCut: false,
  execution: false,
  finalCut: false,
  whiteRay: true,
  leafWave: true,
  seaWave: true,
  floatingBlade: true,
  leafSwarm: true,
  leafStorm: true,
  lightPrison: true,
  celestialBlast: true,
  extermination: true,
  crucifixion: true,
  sentence: true,
  stormCut: false,
  stormFinish: false,
  goldenCut: false,
  markedDagger: true,
  thunderTop: false,
  heavyTop: false,
  greatTop: false,
  markJump: false,
  absoluteJump: false,
  stormReturn: false,
  stormExecution: false,
  stormBurst: false,
  massacre: false,
  stormAnswer: true,
  stormCage: true,
  judgementCut: false,
  judgement: false,
  frostNova: false, // the ice stays, but it opens under the feet
  ember: true, // both are on the body of a foe, which is drawn in the past
  thunder: true,
};

function complete<Any extends { readonly id: string }>(
  known: readonly Any[],
  seen: readonly (Partial<Any> & { readonly id: string })[],
): Any[] {
  const news = new Map(seen.map((one) => [one.id, one]));

  return known.map((one) => {
    const change = news.get(one.id);

    return change === undefined ? one : { ...one, ...change };
  });
}

/** Everybody that a move turns to, in the same order of the match. */
export function foesOf({
  dummies,
  enemies,
  phase,
  trees,
  defeatedBosses,
}: Pick<Surroundings, "dummies" | "enemies" | "phase" | "trees" | "defeatedBosses">): Foe[] {
  return [...dummies, ...enemies.filter(isInReach), ...readOpenBarks(phase, trees, defeatedBosses)];
}

/** What the page draws for a state. The person that the server calls `you` is `ME` in the page. */
export function openState(state: MatchState, you: string): OnlineMoment {
  const events: MatchEvent[] = [];
  const ownEvents: MatchEvent[] = [];
  const start = startOf(state.phase, partySizeOf(state.friends.length + 1));
  let isFromSkill = false;

  for (const event of state.events) {
    if (!("who" in event) || event.who !== you) {
      events.push(event);
      continue;
    }

    // What a blow causes, such as a defeat, comes right after it.
    isFromSkill =
      "strike" in event ? LEAVES_BODY[event.strike] : isFromSkill && !BODY.has(event.kind);
    (isFromSkill ? events : ownEvents).push({ ...event, who: ME });
  }

  function claim<Skill extends { readonly owner: string }>(skill: Skill): Skill {
    return skill.owner === you ? { ...skill, owner: ME } : skill;
  }

  function claimCare(care: Care | null): Care | null {
    return care?.who === you ? { ...care, who: ME } : care;
  }

  const { hope } = state;

  return {
    step: state.step,
    events,
    ownEvents,
    friends: state.friends,
    dummies: complete(start.dummies, state.dummies),
    enemies: complete(start.enemies, state.enemies),
    ...changeCalled(state, (skills) => skills.map(claim)),
    mines: state.mines,
    rocks: state.rocks,
    puddles: state.puddles,
    hearts: state.hearts,
    phase: state.phase,
    defeatedBosses: state.defeatedBosses,
    trees: state.trees,
    rite: state.rite,
    hope: { ...hope, haul: claimCare(hope.haul), vigil: claimCare(hope.vigil) },
    finale: state.finale,
  };
}
