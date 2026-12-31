import { CONSTELLATION, type SkillReach, SKY_SWORD } from "@nelcota/game";
import { Group } from "three";

import { createBatFlockMaker } from "./bats/bat-flock";
import { createThrownAxeMaker, type FlyingAxe } from "./bats/thrown-axe";
import { loadBatAxe } from "./characters/weapons/bat-axe";
import { Pool } from "./drawing/pool";
import { createFlameShot, isFlame } from "./eclipse/abyss/flame-shot";
import { createDartShotMaker, isDart } from "./eclipse/dart/dart-shot";
import { createMoonCircle } from "./eclipse/moon-circle";
import { createUmbralRift } from "./eclipse/rift/umbral-rift";
import { createHeartMaker } from "./effects/heart";
import { createEnemies, type Enemies } from "./enemies/enemies";
import { createArrowEchoes } from "./ice/arrow-echoes";
import { createBlizzard } from "./ice/ground/blizzard";
import { createIceArrowMaker, isIce } from "./ice/ice-arrow";
import { type Feeling, Reactions } from "./reactions";
import type { Aimed, ShownFight } from "./shown-fight";
import { createNightVeil, LATE_SECONDS } from "./skills/night-veil";
import { createReachView, type Standing } from "./skills/reach/reach-view";
import { createSkySeal, type ShownSeal } from "./skills/sky-seal";
import { loadSkySword, type SkySword } from "./skills/sky-sword";
import { createWindFunnel } from "./skills/wind-funnel";
import { createAltarLight } from "./stones/altar-light";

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
  const [createSkySword, createAxe, enemies] = await Promise.all([
    loadSkySword(),
    loadBatAxe(),
    createEnemies(),
  ]);
  const makers = { createSkySword, createThrownAxe: createThrownAxeMaker(createAxe) };

  return (feeling) => createFightView(feeling, enemies, makers);
}

/** What comes from a file. */
interface Makers {
  createSkySword: () => SkySword;
  createThrownAxe: () => FlyingAxe;
}

/** The arrows of ice, the darts and the fires in the air, each kind with its own drawing. */
function createFlights(parent: Group): (arrows: ShownFight["arrows"], seconds: number) => void {
  const echoes = createArrowEchoes();
  const arrows = new Pool(parent, createIceArrowMaker());
  const darts = new Pool(parent, createDartShotMaker());
  const flames = new Pool(parent, createFlameShot, CONSTELLATION.crystals);

  return (flying, seconds) => {
    const drawn = echoes.follow(flying, seconds);

    arrows.show(drawn.filter(isIce), (drawing, arrow) => {
      drawing.show(arrow);
    });
    darts.show(drawn.filter(isDart), (drawing, dart) => {
      drawing.show(dart);
    });
    flames.show(drawn.filter(isFlame), (drawing, flame) => {
      drawing.show(flame);
    });
  };
}

/** What the mage opens on the ground: the circle of the moons and the hole of the rift. */
function createEclipseGrounds(parent: Group): (fight: ShownFight) => void {
  const moons = new Pool(parent, createMoonCircle);
  const rifts = new Pool(parent, createUmbralRift);

  return ({ lunarFields, umbralRifts }) => {
    moons.show(lunarFields, (drawing, field) => {
      drawing.show(field);
    });
    rifts.show(umbralRifts, (drawing, rift) => {
      drawing.show(rift);
    });
  };
}

function createFightView(
  feeling: Feeling,
  enemies: Enemies,
  { createSkySword, createThrownAxe }: Makers,
): FightView {
  const object = new Group();
  const reactions = new Reactions(feeling, enemies);
  const altar = createAltarLight();
  const veil = createNightVeil();
  const reaches = createReachView();
  const winds = new Pool(object, createWindFunnel);
  const seals = new Pool(object, createSkySeal);
  const swords = new Pool(object, createSkySword);
  const showFlights = createFlights(object);
  const showGrounds = createEclipseGrounds(object);
  const rains = new Pool(object, createBlizzard);
  const axes = new Pool(object, createThrownAxe);
  const flocks = new Pool(object, createBatFlockMaker());
  const hearts = new Pool(object, createHeartMaker());

  object.add(reactions.object, veil.object, reaches.object, altar.object);

  return {
    object,
    show(fight, { aimed, reach, foes }, seconds) {
      reactions.show(fight, seconds);
      reactions.aimAt(aimed);
      altar.show(fight, seconds);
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
      showFlights(fight.arrows, seconds);
      showGrounds(fight);
      rains.show(fight.arrowRains, (drawing, rain) => {
        drawing.show(rain);
      });
      axes.show(fight.thrownAxes, (drawing, axe) => {
        drawing.show(axe);
      });
      flocks.show(fight.batFlocks, (drawing, flock) => {
        drawing.show(flock);
      });
      hearts.show(fight.hearts, (drawing, heart) => {
        drawing.show(heart);
      });
    },
  };
}
