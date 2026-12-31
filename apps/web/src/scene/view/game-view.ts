import { type Object3D, Scene } from "three";

import { prepareClothes, releaseClothes } from "../characters/clothes";
import { DECORATION_LAYER } from "../drawing/instances";
import type { PreparePaints, Scenery } from "../lands/scenery";
import type { GameCamera } from "./camera";
import { Daylight } from "./daylight";
import { FrameLimit } from "./frame-limit";
import { createRenderer, openStats } from "./renderer";
import { type Setting, weatherOf } from "./weather";
import { whileShownToAnyLens } from "./whole-view";

interface Drawing {
  /** The browser shrinks the extra pixels, which smooths what MSAA alone cannot: very thin lines. */
  extraResolution: number;
  maxPixelRatio: number;
}

const DRAWINGS = {
  light: { extraResolution: 1, maxPixelRatio: 1 },
  medium: { extraResolution: 1, maxPixelRatio: 1.5 },
  high: { extraResolution: 1.5, maxPixelRatio: 2 },
} as const satisfies Record<string, Drawing>;

/** What a change of the choices has to put in place before the next picture. */
const FITTED = ["quality", "sharpness", "hasShadows", "hasDecoration"] as const;

const MAX_FRAME_SECONDS = 0.1; // after a pause, the world continues instead of jumping

/** How much the person lets the graphics card draw. */
export interface PictureChoices {
  readonly quality: keyof typeof DRAWINGS;
  /** In percent of each side of the picture. */
  readonly sharpness: number;
  readonly hasShadows: boolean;
  readonly hasDecoration: boolean;
  /** The most pictures in a second. Zero is as many as the screen shows. */
  readonly frameLimit: number;
}

export interface GameView {
  objects: Object3D[];
  scenery: Scenery;
  camera: GameCamera;
  /** Called before each frame is drawn. */
  onFrame: (seconds: number, nowMs: number) => void;
  /** Nothing is drawn under a screen that covers all of it. */
  isCovered: () => boolean;
  /** Read before each frame, because the person may change it. */
  readChoices: () => PictureChoices;
  /** Where the match is, which decides the land and the light. Read before each frame too. */
  readSetting: () => Setting;
  /** Called while the scene is prepared, with how much of it is ready, from 0 to 1. */
  onProgress: (share: number) => void;
  /** Called when the graphics card stops answering, and when the world is drawn again or cannot be. */
  onRecovery: (state: "restoring" | "restored" | "failed") => void;
}

/** The sun looks at the same as the camera, because the butterflies have shadows. */
function showDecoration(eyes: readonly Object3D[], isShown: boolean): void {
  for (const { layers } of eyes) {
    if (isShown) {
      layers.enable(DECORATION_LAYER);
      continue;
    }

    layers.disable(DECORATION_LAYER);
  }
}

interface DrawingSession {
  lost: Promise<void>;
  close: () => Promise<void>;
}

async function prepareScene(
  renderer: Awaited<ReturnType<typeof createRenderer>>,
  scene: Scene,
  { camera, onProgress }: GameView,
): Promise<void> {
  // Its paints are prepared too, for who turns it on in the middle of a match.
  camera.lens.layers.enable(DECORATION_LAYER);

  await whileShownToAnyLens(scene, () =>
    renderer.compileAsync(scene, camera.lens, null, ({ loaded, total }) => {
      onProgress(loaded / total);
    }),
  );
}

/** The rest of the scene decides the paints of a land too, because its light falls on them. */
function createPreparer(
  renderer: Awaited<ReturnType<typeof createRenderer>>,
  scene: Scene,
  { lens }: GameView["camera"],
): PreparePaints {
  return async (land) => {
    await whileShownToAnyLens(land, () => renderer.compileAsync(land, lens, scene));
  };
}

function fillScene(daylight: Daylight, { scenery, objects }: GameView): Scene {
  const scene = new Scene();

  scene.background = daylight.horizon;
  scene.add(...daylight.objects, scenery.object, ...objects);

  return scene;
}

/** Match the camera and buffer to the window, also after a zoom or another choice of the person. */
function createSizing(
  box: HTMLElement,
  { camera, readChoices }: GameView,
  renderer: Awaited<ReturnType<typeof createRenderer>>,
  daylight: Daylight,
): { fitToBox: () => void; check: () => void } {
  let pixelRatio = 0;
  let choices = readChoices();

  function fitToBox(): void {
    const { clientWidth: width, clientHeight: height } = box;

    choices = readChoices();

    const { extraResolution, maxPixelRatio } = DRAWINGS[choices.quality];

    daylight.sun.light.castShadow = choices.hasShadows;
    showDecoration([camera.lens, daylight.sun.light.shadow.camera], choices.hasDecoration);

    // Without a size there is no picture, and the lens would divide by nothing.
    if (width === 0 || height === 0) {
      return;
    }

    const wasSized = pixelRatio !== 0;

    pixelRatio = globalThis.devicePixelRatio;

    const finest = Math.min(pixelRatio * extraResolution, maxPixelRatio);
    const ratio = (finest * choices.sharpness) / 100;

    // Setting even the same size clears the canvas, including on the observer's first call.
    if (
      wasSized &&
      camera.picture.width === width &&
      camera.picture.height === height &&
      renderer.getPixelRatio() === ratio
    ) {
      return;
    }

    camera.fitTo(width, height);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);
  }

  return {
    fitToBox,
    check() {
      if (
        pixelRatio !== globalThis.devicePixelRatio ||
        FITTED.some((name) => choices[name] !== readChoices()[name])
      ) {
        fitToBox();
      }
    },
  };
}

function limitFrames(readChoices: GameView["readChoices"], draw: (now: number) => void) {
  const frames = new FrameLimit();

  return (now: number) => {
    if (frames.takes(now, readChoices().frameLimit)) {
      draw(now);
    }
  };
}

async function prepareDrawing(renderer: Awaited<ReturnType<typeof createRenderer>>) {
  prepareClothes(renderer);
  const stats = process.env.NODE_ENV !== "production" ? await openStats(renderer) : null;

  return {
    stats,
    close() {
      stats?.close();
      releaseClothes();
    },
  };
}

async function startDrawing(
  box: HTMLElement,
  view: GameView,
  isFallback: boolean,
): Promise<DrawingSession> {
  const { scenery, camera, onFrame, isCovered, readSetting, readChoices } = view;
  const lost = Promise.withResolvers<void>();
  const renderer = await createRenderer(lost.resolve, isFallback);
  const tools = await prepareDrawing(renderer);
  const daylight = new Daylight();
  const scene = fillScene(daylight, view);
  const prepare = createPreparer(renderer, scene, camera);
  const sizing = createSizing(box, view, renderer, daylight);
  let lastFrame: number | null = null;

  function drawFrame(now: number): void {
    const elapsed = Math.max(0, now - (lastFrame ?? now));
    const seconds = Math.min(elapsed / 1000, MAX_FRAME_SECONDS);
    const isFirst = lastFrame === null;

    lastFrame = now;
    sizing.check();
    onFrame(seconds, now);

    if (!isFirst && isCovered()) {
      return;
    }

    const setting = readSetting();

    daylight.show(setting.phase, weatherOf(setting), seconds);
    scenery.show(setting, prepare);
    daylight.sun.follow(camera.update(seconds), camera.distance);

    try {
      tools.stats?.begin(now);
      renderer.render(scene, camera.lens);
      tools.stats?.update(now);
    } catch (error) {
      console.error(error);
      lost.resolve();
    }
  }

  const observer = new ResizeObserver(sizing.fitToBox);

  async function close(): Promise<void> {
    observer.disconnect();
    tools.close();
    renderer.domElement.remove();
    await renderer.dispose();
  }

  try {
    sizing.fitToBox();
    daylight.show(readSetting().phase, weatherOf(readSetting()), 0);
    await prepareScene(renderer, scene, view);
    sizing.fitToBox();
    drawFrame(performance.now()); // the slowest picture, before anybody sees the game
    await renderer.setAnimationLoop(limitFrames(readChoices, drawFrame));
    box.append(renderer.domElement);
    observer.observe(box);

    return { lost: lost.promise, close };
  } catch (error) {
    await close();

    throw error;
  }
}

/** Replace only the drawing, keeping the same match, camera, models and controls. */
async function recoverDrawing(
  box: HTMLElement,
  view: GameView,
  first: DrawingSession,
): Promise<void> {
  await first.lost;
  view.onRecovery("restoring");
  await first.close();

  const fallback = await startDrawing(box, view, true);

  view.onRecovery("restored");
  await fallback.lost;
  view.onRecovery("failed");
  await fallback.close();
}

/** Opens the 3D view inside a box of the page and keeps it drawing. */
export async function openGameView(box: HTMLElement, view: GameView): Promise<void> {
  const first = await startDrawing(box, view, false);

  recoverDrawing(box, view, first).catch((error: unknown) => {
    console.error(error);
    view.onRecovery("failed");
  });
}
