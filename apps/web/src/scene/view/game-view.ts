import { Color, HemisphereLight, type Object3D, Scene } from "three";
import { WebGPURenderer } from "three/webgpu";

import type { GameCamera } from "./camera";
import { Sun } from "./sun";

// The browser shrinks the extra pixels, which smooths what MSAA alone cannot: very thin lines.
const EXTRA_RESOLUTION = 1.5;
const MAX_PIXEL_RATIO = 2;
const MAX_FRAME_SECONDS = 0.1; // after a pause, the world continues instead of jumping

export interface GameView {
  objects: Object3D[];
  camera: GameCamera;
  /** Called before each frame is drawn. */
  onFrame: (seconds: number) => void;
  /** Called while the scene is prepared, with how much of it is ready, from 0 to 1. */
  onProgress: (share: number) => void;
  /** Called when the graphics card stops answering, and nothing else will be drawn. */
  onLost: () => void;
}

/** Opens the 3D view inside a box of the page and keeps it drawing. */
export async function openGameView(box: HTMLElement, view: GameView): Promise<void> {
  const { objects, camera, onFrame, onProgress, onLost } = view;
  const renderer = new WebGPURenderer({ antialias: true });
  const scene = new Scene();
  const sun = new Sun();
  const reportLoss = renderer.onDeviceLost.bind(renderer);
  let lastFrame = 0;
  let pixelRatio = 0;

  function fitToBox(): void {
    const { clientWidth: width, clientHeight: height } = box;

    // Without a size there is no picture, and the lens would divide by nothing.
    if (width === 0 || height === 0) {
      return;
    }

    camera.lens.aspect = width / height;
    camera.lens.updateProjectionMatrix();
    pixelRatio = globalThis.devicePixelRatio;
    renderer.setPixelRatio(Math.min(pixelRatio * EXTRA_RESOLUTION, MAX_PIXEL_RATIO));
    renderer.setSize(width, height);
  }

  function drawFrame(now: number): void {
    const seconds = Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);

    lastFrame = now;

    // The window went to another screen, or the person changed the zoom of the page.
    if (pixelRatio !== globalThis.devicePixelRatio) {
      fitToBox();
    }

    onFrame(seconds);
    sun.follow(camera.update(seconds), camera.distance);
    renderer.render(scene, camera.lens);
  }

  scene.background = new Color("#33561f");
  scene.add(new HemisphereLight("#fff6e0", "#b9b06a", 1.5), sun.light, sun.light.target);
  scene.add(...objects);
  renderer.shadowMap.enabled = true;
  renderer.onDeviceLost = (loss) => {
    reportLoss(loss);
    onLost();
  };

  await renderer.init();
  fitToBox();
  new ResizeObserver(fitToBox).observe(box);
  // Everything is still visible here, so no skill makes the game stop on its first use.
  await renderer.compileAsync(scene, camera.lens, null, ({ loaded, total }) => {
    onProgress(loaded / total);
  });
  drawFrame(lastFrame); // the slowest picture, so it is ready before anybody sees the game
  box.append(renderer.domElement);
  await renderer.setAnimationLoop(drawFrame);
}
