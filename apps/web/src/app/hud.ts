import {
  type Enemy,
  floorHeightAt,
  FULL_HEALTH,
  fullHealthOf,
  isInReach,
  type Phase,
  SKY_SWORD,
} from "@nelcota/game";

import { createFallenWindow } from "../hud/fallen-window";
import { createFoeBars } from "../hud/foes/foe-bars";
import { createTargetPicker } from "../hud/foes/pick-target";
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

/** From the feet of a friend to their name. */
const FRIEND_METERS = 2.7;

type ShowPart = (match: ShownMatch) => void;

/** The health, the strength of the sword of the sky, the skills and the window of who fell. */
function createPlayerParts(buttons: ControlParts["buttons"]): (player: ShownPlayer) => void {
  const fallen = findPart("fallen");

  if (!(fallen instanceof HTMLDialogElement)) {
    throw new Error("The window of who fell is not a dialog.");
  }

  const health = createMeter(findPart("health"));
  const power = createMeter(findPart("power"));
  const showSkills = createSkillBar(buttons);
  const showFallen = createFallenWindow(fallen, buttons.rise);

  return (player) => {
    health.show(player.health, FULL_HEALTH);
    power.show(player.power, SKY_SWORD.damageToFill);
    showSkills(player);
    showFallen(player);
  };
}

/** Who is being fought, and a bar over each wounded enemy. */
function createFoeParts(me: string, { lens }: GameCamera): ShowPart {
  const pickTarget = createTargetPicker(me);
  const showTarget = createTargetFrame();
  const layer = findPart("foe-bars");
  const showBars = createFoeBars(layer);

  return ({ events, enemies, player }) => {
    const wounded = enemies.filter(
      (enemy) => isInReach(enemy) && enemy.health < fullHealthOf(enemy),
    );

    showTarget(pickTarget(events, enemies, player));
    showBars(
      wounded.map(({ id, kind, phase, health, x, z, height }) => ({
        id,
        share: health / fullHealthOf({ kind, phase }),
        place: placeOnScreen(
          lens,
          { x, y: floorHeightAt({ x, z }) + height + BODY_METERS * sizeOf(kind) + AIR_METERS, z },
          layer,
        ),
      })),
    );
  };
}

/** The name and the health over each friend, and all of them in a corner of the screen. */
function createFriendParts({ lens }: GameCamera): ShowPart {
  const layer = findPart("name-tags");
  const showTags = createNameTags(layer);
  const showParty = createParty(findPart("party"));

  return ({ friends }) => {
    const shown = friends.map(({ id, nickname, isAway, hero, health, x, z }) => ({
      id,
      nickname,
      isAway,
      hero,
      share: health / FULL_HEALTH,
      place: placeOnScreen(lens, { x, y: floorHeightAt({ x, z }) + FRIEND_METERS, z }, layer),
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

export interface Hud {
  /** Somebody has just entered a match. */
  start: () => void;
  show: ShowPart;
}

/** Everything over the game. It writes in the page only what changed. */
export function createHud(
  me: string,
  camera: GameCamera,
  buttons: ControlParts["buttons"],
  lessons: Lessons,
): Hud {
  const showPlayer = createPlayerParts(buttons);
  const showFoes = createFoeParts(me, camera);
  const showFriends = createFriendParts(camera);
  const map = createMapParts();
  const guide = createGuide(me, camera, lessons);

  return {
    start() {
      map.start();
      guide.start();
    },
    show(match) {
      const goal = findGoal(match);

      showPlayer(match.player);
      showFoes(match);
      showFriends(match);
      map.show(match, goal);
      guide.show(match, goal);
    },
  };
}
