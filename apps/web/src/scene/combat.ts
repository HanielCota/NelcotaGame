import { type SkillReach, SKY_SWORD } from "@nelcota/game";
import { Group, type Object3D } from "three";

import { createBatFlockMaker } from "./bats/bat-flock";
import { createThrownAxeMaker, type FlyingAxe } from "./bats/thrown-axe";
import { createBonfireGrounds } from "./bonfire/bonfire-grounds";
import type { ShownPerson } from "./characters/people";
import { loadBatAxe } from "./characters/weapons/bat-axe";
import { type DaggerModel, loadDagger } from "./characters/weapons/dagger";
import { Pool } from "./drawing/pool";
import { createMoonCircle } from "./eclipse/moon-circle";
import { createSpellFlights } from "./eclipse/orb/spell-flights";
import { createUmbralRift } from "./eclipse/rift/umbral-rift";
import { createHeartMaker } from "./effects/heart";
import { createEnemies, type Enemies } from "./enemies/enemies";
import { type EngravingView, loadEngraving } from "./engraving/engraving-view";
import { createArrowEchoes } from "./ice/arrow-echoes";
import { createBlizzard } from "./ice/ground/blizzard";
import { createIceArrowMaker, isIce } from "./ice/ice-arrow";
import { createLeafShots } from "./imperial/blades/leaf-shots";
import { createExterminationSphere } from "./imperial/leaves/extermination-sphere";
import { createRescueLight, findRescues } from "./pets/rescue-light";
import { type Feeling, Reactions } from "./reactions";
import { type CreateTree, loadBoundTrees } from "./ritual/bound-tree";
import { RitualView } from "./ritual/ritual-view";
import type { Aimed, ShownFight } from "./shown-fight";
import { createNightVeil, LATE_SECONDS } from "./skills/night-veil";
import { createReachView, type Standing } from "./skills/reach/reach-view";
import { createSkySeal, type ShownSeal } from "./skills/sky-seal";
import { loadSkySword, type SkySword } from "./skills/sky-sword";
import { createWindFunnel } from "./skills/wind-funnel";
import { createStormGrounds } from "./storm/storm-grounds";
import { onlyMine } from "./team-effects";

/** Who the person points at, and what a skill would touch while they still aim it. */
interface Aiming {
  aimed: Aimed | null;
  reach: SkillReach | null;
  foes: readonly Standing[];
  /** The mark that the next jump of the runner of the storm goes to. */
  pointedMark: number | null;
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
  const [createSkySword, createAxe, enemies, createTree, createEngraving, dagger] =
    await Promise.all([
      loadSkySword(),
      loadBatAxe(),
      createEnemies(),
      loadBoundTrees(),
      loadEngraving(),
      loadDagger(),
    ]);
  const createThrownAxe = createThrownAxeMaker(createAxe);
  const makers = { createSkySword, createThrownAxe, createTree, createEngraving, dagger };

  return (feeling) => createFightView(feeling, enemies, makers);
}

/** What comes from a file. */
interface Makers {
  createSkySword: () => SkySword;
  createThrownAxe: () => FlyingAxe;
  createTree: CreateTree;
  dagger: DaggerModel;
  createEngraving: (parent: Group) => EngravingView;
}

/** Of one volley, so the first one does not build its arrows in the middle of the fight. */
const ARROWS_IN_THE_AIR = 9;

/** The arrows of ice, the darts and the fires in the air, each kind with its own drawing. */
function createFlights(
  parent: Group,
  orbOf: (owner: string) => Object3D | null,
  engraving: EngravingView,
): (arrows: ShownFight["arrows"], seconds: number) => void {
  const echoes = createArrowEchoes();
  const arrows = new Pool(parent, createIceArrowMaker(), ARROWS_IN_THE_AIR);
  const showSpells = createSpellFlights(parent, orbOf);
  const showLeaves = createLeafShots(parent);

  return (flying, seconds) => {
    const drawn = echoes.follow(flying, seconds);

    arrows.show(drawn.filter(isIce), (drawing, arrow) => {
      drawing.show(arrow);
    });
    showSpells(drawn);
    showLeaves(drawn);
    engraving.showFalcons(drawn);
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

/** A light over each friend that somebody may help now. */
function createRescueLights(
  parent: Group,
  me: string,
): (fight: ShownFight, seconds: number) => void {
  const lights = new Pool(parent, createRescueLight);
  let age = 0;

  return ({ player, friends, phase, hope }, seconds) => {
    age += seconds;

    const people = new Map<string, Omit<ShownPerson, "id">>([[me, player]]);

    for (const friend of friends) {
      people.set(friend.id, friend);
    }

    lights.show(findRescues({ phase, hope, people }, age), (drawing, rescue) => {
      drawing.show(rescue);
    });
  };
}

/** The ritual throws its lights and shakes the camera as the rest of the fight does. */
function createRitual(createTree: CreateTree, reactions: Reactions): RitualView {
  return new RitualView(createTree, {
    throwBurst(burst, place, height) {
      reactions.throw(burst, place, height);
    },
    shake(strength) {
      reactions.quake(strength);
    },
  });
}

function createFightView(
  feeling: Feeling,
  enemies: Enemies,
  { createSkySword, createThrownAxe, createTree, createEngraving, dagger }: Makers,
): FightView {
  const object = new Group();
  const reactions = new Reactions(feeling, enemies);
  const ritual = createRitual(createTree, reactions);
  const showRescues = createRescueLights(object, feeling.me);
  const veil = createNightVeil();
  const reaches = createReachView();
  const winds = new Pool(object, createWindFunnel);
  const seals = new Pool(object, createSkySeal);
  const swords = new Pool(object, createSkySword);
  const engraving = createEngraving(object);
  const showFlights = createFlights(object, (owner) => reactions.orbOf(owner), engraving);
  const showGrounds = createEclipseGrounds(object);
  const showBonfires = createBonfireGrounds(object, feeling.me);
  const showStorm = createStormGrounds(object, dagger, feeling.me);
  const spheres = new Pool(object, createExterminationSphere);
  const rains = new Pool(object, createBlizzard);
  const axes = new Pool(object, createThrownAxe);
  const flocks = new Pool(object, createBatFlockMaker());
  const hearts = new Pool(object, createHeartMaker());

  object.add(reactions.object, ritual.object, veil.object, reaches.object);

  return {
    object,
    show(whole, { aimed, reach, foes, pointedMark }, seconds) {
      const hasTeamEffects = feeling.readTeamEffects();
      const mine = hasTeamEffects ? whole : { ...whole, ...onlyMine(whole, feeling.me) };
      // Their gestures also call seals and marks before the skill itself arrives.
      const fight = hasTeamEffects ? whole : { ...mine, friends: [] };

      reactions.show(mine, seconds);
      reactions.aimAt(aimed);
      ritual.show(whole, seconds);
      ritual.aimAt(aimed?.id ?? null);
      showRescues(whole, seconds);
      reaches.show(reach, fight.player, foes, seconds);
      veil.show(
        fight.player,
        fight.fallingSwords.filter(({ owner }) => owner === feeling.me),
      );
      winds.show(fight.whirlwinds, (drawing, wind) => drawing.show(wind));
      seals.show(sealsOf(fight, feeling.me), (drawing, seal) => drawing.show(seal));
      swords.show(fight.fallingSwords, (drawing, sword) => drawing.show(sword));
      showFlights(fight.arrows, seconds);
      showGrounds(fight);
      engraving.show(fight);
      showBonfires(fight);
      showStorm(fight, pointedMark, seconds);
      spheres.show(fight.leafSpheres, (drawing, sphere) => drawing.show(sphere));
      rains.show(fight.arrowRains, (drawing, rain) => drawing.show(rain));
      axes.show(fight.thrownAxes, (drawing, axe) => drawing.show(axe));
      flocks.show(fight.batFlocks, (drawing, flock) => drawing.show(flock));
      hearts.show(fight.hearts, (drawing, heart) => drawing.show(heart));
    },
  };
}
