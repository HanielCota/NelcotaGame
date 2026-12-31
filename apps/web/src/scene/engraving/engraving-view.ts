import type { Beast, DrawnBeast } from "@nelcota/game";
import type { Group } from "three";

import { Pool } from "../drawing/pool";
import type { DrawnArrow } from "../ice/ice-arrow";
import type { ShownFight } from "../shown-fight";
import { createFalconMaker, isFalconShot } from "./beasts/paper-falcon";
import { createJaguarMaker, createOxMaker } from "./beasts/running-beasts";
import { createPeacockPageMaker } from "./page/peacock-page";
import { createWaitingDrawingMaker } from "./page/waiting-drawings";
import { loadPaper } from "./paper";

export interface EngravingView {
  show: (fight: ShownFight) => void;
  /** The falcons, among everything that is in the air. */
  showFalcons: (arrows: readonly DrawnArrow[]) => void;
}

/** What one engraver may have on the ground at the same time. */
const READY_DRAWINGS = 2;

/** Loads the paper of the beasts. What it gives draws everything that leaves the page in one fight. */
export async function loadEngraving(): Promise<(parent: Group) => EngravingView> {
  const [jaguar, ox, falcon, peacock, feather] = await Promise.all([
    loadPaper("jaguar"),
    loadPaper("ox"),
    loadPaper("falcon"),
    loadPaper("peacock"),
    loadPaper("feather"),
  ]);
  const beastMakers = { jaguar: createJaguarMaker(jaguar), ox: createOxMaker(ox) };
  const drawingMakers = {
    jaguar: createWaitingDrawingMaker("jaguar", jaguar),
    ox: createWaitingDrawingMaker("ox", ox),
  };
  const createFalcon = createFalconMaker(falcon);
  const createPage = createPeacockPageMaker(peacock, feather);

  return (parent) => {
    const kinds = (["jaguar", "ox"] as const satisfies readonly DrawnBeast[]).map((kind) => ({
      isOfKind: ({ beast }: Pick<Beast, "beast">) => beast === kind,
      beasts: new Pool(parent, beastMakers[kind]),
      drawings: new Pool(parent, drawingMakers[kind], READY_DRAWINGS),
    }));
    const pages = new Pool(parent, createPage);
    const falcons = new Pool(parent, createFalcon);

    return {
      show({ beasts, drawings, peacockPages, enemies }) {
        for (const kind of kinds) {
          kind.beasts.show(beasts.filter(kind.isOfKind), (drawing, beast) => {
            drawing.show(
              beast,
              enemies.find(({ id }) => id === beast.foe),
            );
          });
          kind.drawings.show(drawings.filter(kind.isOfKind), (drawing, waiting) => {
            drawing.show(waiting);
          });
        }

        pages.show(peacockPages, (drawing, page) => {
          drawing.show(page);
        });
      },
      showFalcons(arrows) {
        falcons.show(arrows.filter(isFalconShot), (drawing, falconShot) => {
          drawing.show(falconShot);
        });
      },
    };
  };
}
