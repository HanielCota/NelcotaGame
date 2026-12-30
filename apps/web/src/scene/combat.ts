import { type SkillReach, SKY_SWORD } from "@nelcota/game";
import { Group } from "three";

import { Pool } from "./drawing/pool";
import { createHeartMaker } from "./effects/heart";
import { createEnemies, type Enemies } from "./enemies/enemies";
import { createArrowEchoes } from "./ice/arrow-echoes";
import { createBlizzard } from "./ice/ground/blizzard";
import { createIceArrowMaker } from "./ice/ice-arrow";
import { type Feeling, Reactions } from "./reactions";
import type { Aimed, ShownFight } from "./shown-fight";
import { createNightVeil, LATE_SECONDS } from "./skills/night-veil";
import { createReachView, type Standing } from "./skills/reach/reach-view";
import { createSkySeal, type ShownSeal } from "./skills/sky-seal";
import { loadSkySword, type SkySword } from "./skills/sky-sword";
import { createWindFunnel } from "./skills/wind-funnel";

/** Who the person points at, and what a skill would touch while they still aim it. */
interface Aiming {
  aimed: Aimed | null;
  reach: SkillReach | null;
  foes: readonly Standing[];
}

export interface FightView {
  object: Group;
  show: (fight: ShownFight, aiming: Aiming, seconds: number) => void;
}

/** The seals of the swords, also of the ones that were not called yet, from the first gesture. */
function sealsOf({ player, friends, fallingSwords }: ShownFight, me: string): ShownSeal[] {
  const fallen = fallingSwords.map((sword) => ({ ...sword, gestureSeconds: Infinity }));
  const callers = [{ ...player, id: me }, ...friends].filter(
    ({ id }) => !fallen.some(({ owner }) => owner === id),
  );

  return [
    ...fallen,
    ...callers.flatMap(({ action, actionSeconds }) =>
      action.kind === "skySword" && actionSeconds <= SKY_SWORD.callsAt + LATE_SECONDS
        ? [{ ...action.target, gestureSeconds: actionSeconds, seconds: 0 }]
        : [],
    ),
  ];
}

/** Loads what the fight needs. What it gives draws the fight of one person, and what everybody called around. */
export async function loadFight(): Promise<(feeling: Feeling) => FightView> {
  const [createSkySword, enemies] = await Promise.all([loadSkySword(), createEnemies()]);

  return (feeling) => createFightView(feeling, enemies, createSkySword);
}

function createFightView(
  feeling: Feeling,
  enemies: Enemies,
  createSkySword: () => SkySword,
): FightView {
  const object = new Group();
  const reactions = new Reactions(feeling, enemies);
  const veil = createNightVeil();
  const reaches = createReachView();
  const winds = new Pool(object, createWindFunnel);
  const seals = new Pool(object, createSkySeal);
  const swords = new Pool(object, createSkySword);
  const arrows = new Pool(object, createIceArrowMaker());
  const arrowEchoes = createArrowEchoes();
  const rains = new Pool(object, createBlizzard);
  const hearts = new Pool(object, createHeartMaker());

  object.add(reactions.object, veil.object, reaches.object);

  return {
    object,
    show(fight, { aimed, reach, foes }, seconds) {
      reactions.show(fight, seconds);
      reactions.aimAt(aimed);
      reaches.show(reach, fight.player, foes, seconds);
      veil.show(
        fight.player,
        fight.fallingSwords.filter(({ owner }) => owner === feeling.me),
      );
      winds.show(fight.whirlwinds, (drawing, wind) => {
        drawing.show(wind);
      });
      seals.show(sealsOf(fight, feeling.me), (drawing, seal) => {
        drawing.show(seal);
      });
      swords.show(fight.fallingSwords, (drawing, sword) => {
        drawing.show(sword);
      });
      arrows.show(arrowEchoes.follow(fight.arrows, seconds), (drawing, arrow) => {
        drawing.show(arrow);
      });
      rains.show(fight.arrowRains, (drawing, rain) => {
        drawing.show(rain);
      });
      hearts.show(fight.hearts, (drawing, heart) => {
        drawing.show(heart);
      });
    },
  };
}
