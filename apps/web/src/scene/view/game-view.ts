import { type Object3D, Scene } from "three";

import type { PreparePaints, Scenery, Setting } from "../lands/scenery";
import type { GameCamera } from "./camera";
import { Daylight } from "./daylight";
import { createRenderer } from "./renderer";

interface Drawing {
  /** The browser shrinks the extra pixels, which smooths what MSAA alone cannot: very thin lines. */
  extraResolution: number;
  maxPixelRatio: number;
  hasShadows: boolean;
}

const DRAWINGS = {
  light: { extraResolution: 1, maxPixelRatio: 1, hasShadows: false },
  medium: { extraResolution: 1, maxPixelRatio: 1.5, hasShadows: true },
  high: { extraResolution: 1.5, maxPixelRatio: 2, hasShadows: true },
} as const satisfies Record<string, Drawing>;

const MAX_FRAME_SECONDS = 0.1; // after a pause, the world continues instead of jumping

export interface GameView {
  objects: Object3D[];
  scenery: Scenery;
  camera: GameCamera;
  /** Called before each frame is drawn. */
  onFrame: (seconds: number, nowMs: number) => void;
  /** Nothing is drawn under a screen that covers all of it. */
  isCovered: () => boolean;
  /** How much to draw. Read before each frame, because the person may change it. */
  readQuality: () => keyof typeof DRAWINGS;
  /** Where the match is, which decides the land and the light. Read before each frame too. */
  readSetting: () => Setting;
  /** Called while the scene is prepared, with how much of it is ready, from 0 to 1. */
  onProgress: (share: number) => void;
  /** Called when the graphics card stops answering, and nothing else will be drawn. */
  onLost: () => void;
}

/** Everything, also what the lens does not see from where it starts. Gives how to undo it. */
function showToAnyLens(scene: Scene): () => void {
  const culled: Object3D[] = [];

  scene.traverse((part) => {
    if (part.frustumCulled) {
      part.frustumCulled = false;
      culled.push(part);
    }
  });

  return () => {
    for (const part of culled) {
      part.frustumCulled = true;
    }
  };
}

/** Restore normal culling even if the graphics card fails to prepare the scene. */
async function prepareScene(
  renderer: Awaited<ReturnType<typeof createRenderer>>,
  scene: Scene,
  { camera, onProgress }: GameView,
): Promise<void> {
  const hideAgain = showToAnyLens(scene);

  try {
    await renderer.compileAsync(scene, camera.lens, null, ({ loaded, total }) => {
      onProgress(loaded / total);
    });
  } finally {
    hideAgain();
  }
}

/** The rest of the scene decides the paints of a land too, because its light falls on them. */
function createPreparer(
  renderer: Awaited<ReturnType<typeof createRenderer>>,
  scene: Scene,
  { lens }: GameView["camera"],
): PreparePaints {
  return async (land) => {
    await renderer.compileAsync(land, lens, scene);
  };
}

function fillScene(daylight: Daylight, { scenery, objects }: GameView): Scene {
  const scene = new Scene();

  scene.background = daylight.horizon;
  scene.add(...daylight.objects, scenery.object, ...objects);

  return scene;
}

/** Opens the 3D view inside a box of the page and keeps it drawing. */
export async function openGameView(box: HTMLElement, view: GameView): Promise<void> {
  const { scenery, camera, onFrame, isCovered, readQuality, readSetting } = view;
  const renderer = await createRenderer(view.onLost);
  const daylight = new Daylight();
  const scene = fillScene(daylight, view);
  const prepare = createPreparer(renderer, scene, camera);

  let isReady = false;
  let lastFrame = 0;
  let pixelRatio = 0;
  let quality = readQuality();

  function fitToBox(): void {
    const { clientWidth: width, clientHeight: height } = box;
    const { extraResolution, maxPixelRatio } = DRAWINGS[quality];

    // Without a size there is no picture, and the lens would divide by nothing.
    if (width === 0 || height === 0) {
      return;
    }

    camera.fitTo(width, height);
    pixelRatio = globalThis.devicePixelRatio;
    renderer.setPixelRatio(Math.min(pixelRatio * extraResolution, maxPixelRatio));
    renderer.setSize(width, height);
  }

  function applyQuality(): void {
    quality = readQuality();
    daylight.sun.light.castShadow = DRAWINGS[quality].hasShadows;
    fitToBox();
  }

  function drawFrame(now: number): void {
    const seconds = Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);

    lastFrame = now;

    // The window went to another screen, or the person changed the zoom of the page.
    if (pixelRatio !== globalThis.devicePixelRatio) {
      fitToBox();
    }

    if (quality !== readQuality()) {
      applyQuality();
    }

    onFrame(seconds, now);

    if (isReady && isCovered()) {
      return;
    }

    const setting = readSetting();

    daylight.show(setting.phase);
    scenery.show(setting, prepare);
    daylight.sun.follow(camera.update(seconds), camera.distance);
    renderer.render(scene, camera.lens);
  }

  applyQuality();
  daylight.show(readSetting().phase);

  try {
    await prepareScene(renderer, scene, view);
    fitToBox();
    drawFrame(lastFrame); // the slowest picture, so it is ready before anybody sees the game
    isReady = true;
    await renderer.setAnimationLoop(drawFrame);
    box.append(renderer.domElement);
    new ResizeObserver(fitToBox).observe(box);
  } catch (error) {
    await renderer.dispose();

    throw error;
  }
}
