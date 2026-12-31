import { floorHeightAt } from "@nelcota/game";
import type { Group, Object3D } from "three";

import { Pool } from "../../drawing/pool";
import { sizeOf } from "../../enemies/enemy-looks";
import type { ShownFight } from "../../shown-fight";
import { createGraspViewMaker, HELD_MIDDLE_METERS, type ShownGrasp } from "./grasp-view";
import { createTether, type Pull } from "./tether";
import { createThrowMark, throwsOf } from "./throw-mark";

type Holder = Pick<ShownFight["friends"][number], "id" | "action">;

/** Everything that the gravity mages do to who floats: the light around them, the thread and the mark. */
export function createGravityView(
  parent: Group,
  orbOf: (owner: string) => Object3D | null,
): (fight: ShownFight, me: string) => void {
  const grasps = new Pool(parent, createGraspViewMaker());
  const tethers = new Pool(parent, createTether);
  const marks = new Pool(parent, createThrowMark);

  /** Only while the wand still points at it: what was thrown flies alone. */
  function pullOf(grasp: ShownGrasp, size: number, holders: readonly Holder[]): Pull[] {
    const holder = holders.find(({ id }) => id === grasp.owner);
    const orb = orbOf(grasp.owner);

    if (orb === null || holder === undefined || holder.action.kind === "hurl") {
      return [];
    }

    const { x, z, height, seconds } = grasp;
    const y = floorHeightAt(grasp) + height + HELD_MIDDLE_METERS * size;

    return [{ orb, to: { x, y, z }, seconds }];
  }

  return ({ grasps: held, player, friends, enemies }, me) => {
    const people = [{ ...player, id: me }, ...friends];
    const sized = held.map((grasp) => {
      const enemy = enemies.find(({ id }) => id === grasp.foe);

      return { ...grasp, size: enemy === undefined ? 1 : sizeOf(enemy.kind) };
    });

    grasps.show(sized, (drawing, grasp) => {
      drawing.show(grasp);
    });
    tethers.show(
      sized.flatMap((grasp) => pullOf(grasp, grasp.size, people)),
      (drawing, pull) => {
        drawing.show(pull);
      },
    );
    marks.show(throwsOf(people, me, { grasps: held, enemies }), (drawing, place) => {
      drawing.show(place);
    });
  };
}
