import { DirectionalLight, Vector3 } from "three";

import { SHADOW_ONLY_LAYER } from "../drawing/instances";

const TO_THE_SUN = new Vector3(-8, 14, 5).normalize();
const SUN_METERS = 50;
const SHADOW_PIXELS = 2048;

/** How much of the ground has shadows, for each meter between the camera and what it looks at. */
const REACH_PER_METER = 1.2;

// Two directions of the picture that the sun takes of the ground.
const ACROSS = new Vector3(0, 1, 0).cross(TO_THE_SUN).normalize();
const UPWARD = TO_THE_SUN.clone().cross(ACROSS);

/** The late afternoon light. Its shadows cover only what is near the camera. */
export class Sun {
  readonly light = new DirectionalLight("#fff0d6", 2.3);

  constructor() {
    const { shadow } = this.light;

    this.light.castShadow = true;
    shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
    shadow.camera.layers.enable(SHADOW_ONLY_LAYER);
    shadow.camera.near = 1;
    shadow.camera.far = SUN_METERS * 2;
    shadow.normalBias = 0.05;
  }

  /** Lights the ground around a point, as far as a camera at this distance can see. */
  follow(point: Vector3, cameraMeters: number): void {
    const reach = Math.ceil(cameraMeters * REACH_PER_METER);
    const { target, shadow } = this.light;

    if (shadow.camera.right !== reach) {
      shadow.camera.left = -reach;
      shadow.camera.right = reach;
      shadow.camera.top = reach;
      shadow.camera.bottom = -reach;
      shadow.camera.updateProjectionMatrix();
    }

    // Walks in whole pixels of the shadow. Anything else makes the edges tremble with the camera.
    const pixel = (reach * 2) / SHADOW_PIXELS;
    const across = point.dot(ACROSS);
    const upward = point.dot(UPWARD);

    target.position
      .copy(point)
      .addScaledVector(ACROSS, Math.round(across / pixel) * pixel - across)
      .addScaledVector(UPWARD, Math.round(upward / pixel) * pixel - upward);
    this.light.position.copy(TO_THE_SUN).multiplyScalar(SUN_METERS).add(target.position);
  }
}
