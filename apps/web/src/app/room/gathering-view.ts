import { floorHeightAt } from "@nelcota/game";

import type { GameCamera } from "../../scene/view/camera";
import { gatherFor } from "../../scene/view/gathering";
import { placeOnScreen } from "../../scene/view/place-on-screen";
import type { ShownMatch } from "../match/shown-match";
import { createLineup, type Seats } from "./lineup";

/** From the feet of somebody to their plate, just over the horns. */
const PLATE_METERS = 2.35;

type Point = ReturnType<typeof placeOnScreen>;

/** Puts everybody in front of the camera, and their plates over them. */
export function createGatheringView(
  camera: GameCamera,
  layer: HTMLElement,
  placeSpots: (points: readonly Point[]) => void,
): (seats: Seats, you: string) => ShownMatch {
  const lineUp = createLineup();

  return (seats, you) => {
    const { spots, portrait } = gatherFor(camera.lens.aspect);

    camera.portray(portrait);
    camera.update(0); // the plates need the lens where it is going to be in this picture
    camera.lens.updateMatrixWorld();
    placeSpots(
      spots.map(({ x, z }) =>
        placeOnScreen(camera.lens, { x, y: floorHeightAt({ x, z }) + PLATE_METERS, z }, layer),
      ),
    );

    return lineUp(seats, you, spots);
  };
}
