import {
  changeCalled,
  createMatch,
  type Dummy,
  type Enemy,
  isInReach,
  type MatchEvent,
  type Phase,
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

const starts = new Map<Phase, Surroundings>();

/** The server says only what changed since the start of a phase, which is the same for everybody. */
function startOf(phase: Phase): Surroundings {
  const known = starts.get(phase);

  if (known !== undefined) {
    return known;
  }

  const start = createMatch(phase).readSurroundings();

  // States share the unchanged bodies, so a later picture cannot edit an earlier one.
  for (const body of [...start.dummies, ...start.enemies]) {
    Object.freeze(body);
  }

  starts.set(phase, start);

  return start;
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

/** Everybody that a blow can reach, in the same order of the match. */
export function foesOf({ dummies, enemies }: Surroundings): (Dummy | Enemy)[] {
  return [...dummies, ...enemies.filter(isInReach)];
}

/** What the page draws for a state. The person that the server calls `you` is `ME` in the page. */
export function openState(state: MatchState, you: string): OnlineMoment {
  const events: MatchEvent[] = [];
  const ownEvents: MatchEvent[] = [];
  const start = startOf(state.phase);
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

  return {
    step: state.step,
    events,
    ownEvents,
    friends: state.friends,
    dummies: complete(start.dummies, state.dummies),
    enemies: complete(start.enemies, state.enemies),
    ...changeCalled(state, (skills) => skills.map(claim)),
    mines: state.mines,
    hearts: state.hearts,
    phase: state.phase,
    defeatedBosses: state.defeatedBosses,
  };
}
