import { DEFAULT_SETTINGS, type Quality, STORAGE_KEY } from "../hud/menu/settings";

const WAIT_MS = 20_000;

/** Without a graphics card, a second page takes over 20 seconds while the first one draws. */
const OPENING_MS = 60_000;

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

interface Opening {
  readonly width: number;
  readonly height: number;
  /** Without a graphics card each picture takes long, so only tests about the drawing need more. */
  readonly quality?: Quality;
  /** Runs before the code of the page, each time that it opens. */
  readonly script?: string;
  /** What a script cannot do, such as a cookie that no script reads. */
  readonly prepare?: (view: Bun.WebView) => Promise<void>;
  readonly isReady: string;
}

/**
 * Chooses the quality as a person would have done in an earlier visit. Only once for each window:
 * the windows share what the browser keeps, and a reload must find what the test has changed.
 */
function chooseQuality(quality: Quality): string {
  const settings = JSON.stringify(JSON.stringify({ ...DEFAULT_SETTINGS, quality }));

  return `if (sessionStorage.getItem("is-chosen") === null) {
    sessionStorage.setItem("is-chosen", "yes");
    localStorage.setItem("${STORAGE_KEY}", ${settings});
  }`;
}

/** For the tests: the game in a window of this size, when it is ready. */
export async function openPage(address: string, opening: Opening): Promise<Bun.WebView> {
  const { width, height, quality = "light", script = "", prepare, isReady } = opening;

  // Closes a page that did not open. It would go on drawing, and slow down all the next tests.
  await using opened = new AsyncDisposableStack();
  const view = opened.use(new Bun.WebView({ backend: { type: "chrome", url: false } }));

  await view.navigate("about:blank"); // the size can only change after the first page
  await view.resize(width, height);
  await view.cdp("Page.enable");
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", {
    source: `${chooseQuality(quality)}\n${script}`,
  });
  await prepare?.(view);
  await view.navigate(address);
  await waitUntil(view, isReady, Date.now() + OPENING_MS);
  opened.move();

  return view;
}
