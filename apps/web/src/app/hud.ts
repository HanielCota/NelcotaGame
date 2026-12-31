import {
  type Dummy,
  type Enemy,
  floorHeightAt,
  FULL_HEALTH,
  FULL_STAMINA,
  fullHealthOf,
  isEnemy,
  isInReach,
  type Phase,
  POWER_TO_FILL,
  watchOf,
} from "@nelcota/game";

import { createAilmentPlate } from "../hud/ailment/ailment-plate";
import { createComboSign } from "../hud/combo/combo-sign";
import { createComboCounter } from "../hud/combo/count-combo";
import { createFallenWindow } from "../hud/fallen-window";
import type { ScreenPoint } from "../hud/floating-texts";
import { createFoeBars } from "../hud/foes/foe-bars";
import { createLockMark, type LockPlace } from "../hud/foes/lock-mark";
import { createTargetPicker } from "../hud/foes/pick-target";
import { createRetreatSigns } from "../hud/foes/retreat-signs";
import { createTargetFrame } from "../hud/foes/target-frame";
import { createNameTags } from "../hud/friends/name-tags";
import { createParty } from "../hud/friends/party";
import type { Lessons } from "../hud/guide/first-steps-panel";
import { createMapPicture } from "../hud/map/map-picture";
import { createMinimap } from "../hud/map/minimap";
import { nameOfPlaceAt } from "../hud/map/place-names";
import { createWorldMap } from "../hud/map/world-map";
import { createMeter } from "../hud/meter";
import { findPart } from "../hud/page";
import { createSkillBar } from "../hud/skill-bar";
import type { ControlParts } from "../input/controls";
import { sizeOf } from "../scene/enemies/enemy-looks";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";
import { createGuide, findGoal } from "./guide";
import type { ShownMatch, ShownPlayer } from "./match/shown-match";

/** From the feet of an enemy to its bar: the body, which may be a big one, and a little air. */
const BODY_METERS = 1.3;
const AIR_METERS = 0.8;

/** From the feet to the head of a dummy. */
const DUMMY_METERS = 1.7;

/** From the feet of a friend to their name. */
const FRIEND_METERS = 2.7;

type ShowPart = (match: ShownMatch) => void;

export interface Hud {
  /** Somebody has just entered a match. */
  start: () => void;
  /** The aim may be locked on a foe. The seconds are the ones since the last picture. */
  show: (match: ShownMatch, locked: Dummy | Enemy | null, seconds: number) => void;
}

/** The health, the strength of the sword of the sky, the stamina, the ailment, the skills and the window of who fell. */
function createPlayerParts(buttons: ControlParts["buttons"]): (player: ShownPlayer) => void {
  const fallen = findPart("fallen");

  if (!(fallen instanceof HTMLDialogElement)) {
    throw new Error("The window of who fell is not a dialog.");
  }

  const health = createMeter(findPart("health"));
  const power = createMeter(findPart("power"));
  const stamina = createMeter(findPart("stamina"));
  const showAilment = createAilmentPlate(findPart("ailment"));
  const showSkills = createSkillBar(buttons);
  const showFallen = createFallenWindow(fallen, buttons.rise);

  return (player) => {
    health.show(player.health, FULL_HEALTH);
    power.show(player.power, POWER_TO_FILL[player.hero]);
    stamina.show(player.stamina, FULL_STAMINA);
    showAilment(player);
    showSkills(player);
    showFallen(player);
  };
}

/** Around the body of who the aim is locked on. */
function placeLock(camera: GameCamera, foe: Dummy | Enemy): LockPlace {
  const { x, z } = foe;
  const meters = isEnemy(foe) ? BODY_METERS * sizeOf(foe.kind) : DUMMY_METERS;
  const feet = floorHeightAt(foe) + (isEnemy(foe) ? foe.height : 0);
  const low = placeOnScreen(camera, { x, y: feet, z });
  const high = placeOnScreen(camera, { x, y: feet + meters, z });
  const side = placeOnScreen(camera, { x: x + meters, y: feet, z });

  return {
    middle: { x: (low.x + high.x) / 2, y: (low.y + high.y) / 2 },
    wide: side.x - low.x, // a body is about as wide as it is tall, and the camera sees it from above
  };
}

/** Where the bar of an enemy goes. */
function placeOverHead(camera: GameCamera, { x, z, height, kind }: Enemy): ScreenPoint {
  const y = floorHeightAt({ x, z }) + height + BODY_METERS * sizeOf(kind) + AIR_METERS;

  return placeOnScreen(camera, { x, y, z });
}

/** Who is being fought, and a bar over each wounded enemy. */
function createFoeParts(
  me: string,
  camera: GameCamera,
): { start: () => void; show: (match: ShownMatch, locked: Dummy | Enemy | null) => void } {
  const targets = createTargetPicker(me);
  const showTarget = createTargetFrame();
  const showBars = createFoeBars(findPart("foe-bars"));
  const showLock = createLockMark(findPart("lock-mark"));
  const showRetreats = createRetreatSigns(findPart("retreat-signs"));

  return {
    start: targets.start,
    show({ events, enemies, player }, locked) {
      const wounded = enemies.filter(
        (enemy) => isInReach(enemy) && enemy.health < fullHealthOf(enemy),
      );

      const fought = targets.pick(events, enemies, player);
      const lockedEnemy = locked !== null && isEnemy(locked) ? locked : null;

      const healing = wounded.filter((enemy) => watchOf(enemy) === "retreating");
      // Who left the circle no longer sees the boss, and still has to know what it lost.
      const target = lockedEnemy ?? fought ?? healing[0] ?? null;

      showTarget(target, {
        isLocked: lockedEnemy !== null,
        isHealing: healing.some((enemy) => enemy === target),
      });
      showRetreats(healing.map((enemy) => ({ id: enemy.id, place: placeOverHead(camera, enemy) })));
      showLock(locked === null ? null : placeLock(camera, locked));
      showBars(
        wounded.map((enemy) => ({
          id: enemy.id,
          share: enemy.health / fullHealthOf(enemy),
          place: placeOverHead(camera, enemy),
        })),
      );
    },
  };
}

/** The name and the health over each friend, and all of them in a corner of the screen. */
function createFriendParts(camera: GameCamera): ShowPart {
  const showTags = createNameTags(findPart("name-tags"));
  const showParty = createParty(findPart("party"));

  return ({ friends }) => {
    const shown = friends.map(({ id, nickname, isAway, hero, health, x, z }) => ({
      id,
      nickname,
      isAway,
      hero,
      share: health / FULL_HEALTH,
      place: placeOnScreen(camera, { x, y: floorHeightAt({ x, z }) + FRIEND_METERS, z }),
    }));

    showParty(shown);
    showTags(shown);
  };
}

function findCanvas(id: string): HTMLCanvasElement {
  const canvas = findPart(id);

  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error(`The part "${id}" of the page is not a canvas.`);
  }

  return canvas;
}

interface MapParts {
  start: () => void;
  show: (match: ShownMatch, goal: Enemy | null) => void;
}

/**
 * The map of the surroundings, the whole one and the name of the place. The list of places closes
 * when one is chosen.
 */
function createMapParts(): MapParts {
  const places = findPart("places");
  const here = findPart("here");
  const picture = createMapPicture();
  const drawMinimap = createMinimap(findCanvas("minimap"), picture.canvas);
  const worldMap = createWorldMap(findCanvas("whole-map"), picture.canvas);
  let phase: Phase | null = null;

  /** Under the map, and in the list of where to travel. */
  function showPlace(name: string): void {
    if (here.textContent === name) {
      return;
    }

    here.textContent = name;

    for (const link of places.querySelectorAll("a")) {
      link.ariaCurrent = link.textContent === name ? "location" : null;
    }
  }

  places.addEventListener("click", ({ target }) => {
    if (target instanceof HTMLAnchorElement) {
      places.hidePopover();
    }
  });

  return {
    start() {
      phase = null;
    },
    show({ phase: now, player, enemies, friends }, goal) {
      const foes = enemies.filter(isInReach);

      // Another scenery, to discover from the beginning.
      if (now !== phase) {
        phase = now;
        picture.paint(now);
        worldMap.start();
      }

      drawMinimap(player, foes, friends, goal);
      worldMap.show({ player, foes, friends, goal });
      showPlace(nameOfPlaceAt(player));
    },
  };
}

/** Everything over the game. It writes in the page only what changed. */
export function createHud(
  me: string,
  camera: GameCamera,
  buttons: ControlParts["buttons"],
  lessons: Lessons,
): Hud {
  const showPlayer = createPlayerParts(buttons);
  const foes = createFoeParts(me, camera);
  const combo = createComboCounter(me);
  const showCombo = createComboSign();
  const showFriends = createFriendParts(camera);
  const map = createMapParts();
  const guide = createGuide(me, camera, lessons);

  return {
    start() {
      foes.start();
      combo.start();
      map.start();
      guide.start();
    },
    show(match, locked, seconds) {
      const goal = findGoal(match);

      showPlayer(match.player);
      foes.show(match, locked);
      showCombo(combo.count(match.events, seconds));
      showFriends(match);
      map.show(match, goal);
      guide.show(match, goal);
    },
  };
}
