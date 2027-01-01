import { wantOf } from "../combat/action";
import type { Foe } from "../combat/foe";
import { cleanDelay } from "../combat/received/late-blows";
import { keepOffRocks, type Rock } from "../enemies/ground/rocks";
import { stepsIn } from "../time";
import { cleanCommand, type Command, STANDING, type Want } from "./command";
import type { Player } from "./player";
import { stepPlayer } from "./step-player";

/** A press is remembered this long, so what is asked a little early is not lost. */
const MEMORY_STEPS = stepsIn(0.2);

/** Each click of a combo counts, even the one at the beginning of the swing before it. */
const SWING_MEMORY_STEPS = stepsIn(0.34);

/** For how many steps each press still counts. */
export type Presses = ReadonlyMap<Want, number>;

/** Somebody and what they asked for and did not get yet. */
export interface Body {
  readonly player: Player;
  readonly presses: Presses;
}

function memoryOf(want: Want): number {
  return want === "swing" ? SWING_MEMORY_STEPS : MEMORY_STEPS;
}

/** The presses after somebody asks for more. */
export function rememberWants(presses: Presses, wants: readonly Want[]): Presses {
  return new Map([...presses, ...wants.map((want) => [want, memoryOf(want)] as const)]);
}

/** What may stop a body, or call its moves. */
export interface Near {
  readonly foes: readonly Foe[];
  readonly rocks: readonly Rock[];
}

/** What somebody holds from one step to the next. */
export type Held = Omit<Command, "wants">;

/** One step of somebody who holds all of this. The command must be clean. */
export function stepBody(
  { player: before, presses }: Body,
  held: Held,
  { foes, rocks }: Near,
): Body {
  const moved = stepPlayer(before, { ...held, wants: [...presses.keys()] }, foes);
  const player = keepOffRocks(moved, rocks);
  const { action } = player;
  const started = action.kind !== "free" && action.steps === 1 ? wantOf(action) : null;
  const left = [...presses]
    .map(([want, steps]) => [want, want === started ? 0 : steps - 1] as const)
    .filter(([, steps]) => steps > 0);

  return { player, presses: new Map(left) };
}

/**
 * What a match will probably answer to a command, for a page that does not want to wait for it. Only
 * the match knows about blows and falls.
 */
export function guessStep({ player, presses }: Body, command: Command, near: Near): Body {
  const { wants, ...held } = cleanCommand(command);

  return stepBody({ player, presses: rememberWants(presses, wants) }, held, near);
}

/** What somebody wants, and for how many steps each press still counts. */
interface Wish {
  readonly held: Held;
  /** How many steps in the past they see the match. */
  readonly delay: number;
  readonly presses: Presses;
}

const NO_WISH: Wish = { held: STANDING, delay: 0, presses: new Map() };

/** What each person of a match wants now. */
export class Wishes {
  private readonly wishes = new Map<string, Wish>();

  of(id: string): Wish {
    return this.wishes.get(id) ?? NO_WISH;
  }

  /** The delay says how many steps in the past they see the match. */
  add(id: string, { wants, ...held }: Command, delay: number): void {
    const presses = rememberWants(this.of(id).presses, wants);

    this.wishes.set(id, { held, delay: cleanDelay(delay), presses });
  }

  /** The presses that did not become a move yet. */
  leave(id: string, presses: Presses): void {
    this.wishes.set(id, { ...this.of(id), presses });
  }

  forget(id: string): void {
    this.wishes.delete(id);
  }
}
