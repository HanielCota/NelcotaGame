/** Something that goes to a goal, passes it a little and comes back. */
export interface Spring {
  at: number;
  speed: number;
}

/** A spring explodes in longer steps. */
const LONGEST_STEP = 1 / 120;

/**
 * Moves a spring to its goal. The pull is how hard it goes there, and the brake is a share of what
 * would stop it without swinging.
 */
export function moveSpring(
  spring: Spring,
  goal: number,
  { pull, brake }: { readonly pull: number; readonly brake: number },
  seconds: number,
): number {
  const steps = Math.ceil(seconds / LONGEST_STEP);
  const drag = 2 * Math.sqrt(pull) * brake;

  for (let step = 0; step < steps; step += 1) {
    const part = seconds / steps;

    spring.speed += ((goal - spring.at) * pull - spring.speed * drag) * part;
    spring.at += spring.speed * part;
  }

  return spring.at;
}
