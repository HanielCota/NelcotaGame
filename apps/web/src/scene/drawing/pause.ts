/** Lets the page draw, and receive the files that arrived meanwhile. */
export function pause(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve);
  });
}

/** Half of a picture at 60 per second, so the other half is left for the game. */
const WORK_MS = 8;

/** Does a long work that is already split into small steps, and lets the page draw between them. */
export async function doInPieces<Step>(work: Iterable<Step>): Promise<Step[]> {
  const done: Step[] = [];
  let startedAt = performance.now();

  for (const step of work) {
    done.push(step);

    if (performance.now() - startedAt > WORK_MS) {
      // eslint-disable-next-line no-await-in-loop -- the pause between the pieces is the point
      await pause();
      startedAt = performance.now();
    }
  }

  return done;
}
