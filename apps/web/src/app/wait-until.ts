const WAIT_MS = 20_000;

/** For the tests that open the page: waits for something to be true in it, with a limit. */
export async function waitUntil(
  view: Bun.WebView,
  condition: string,
  deadline = Date.now() + WAIT_MS,
): Promise<void> {
  if ((await view.evaluate(condition)) === true) {
    return;
  }

  if (Date.now() > deadline) {
    throw new Error(`The page never reached: ${condition}`);
  }

  await Bun.sleep(20);
  await waitUntil(view, condition, deadline);
}
