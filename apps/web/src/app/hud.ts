import {
  type Enemy,
  floorHeightAt,
  type Foe,
  FULL_HEALTHS,
  FULL_STAMINAS,
  fullHealthOf,
  type GroundPoint,
  isEnemy,
  isInReach,
  mostHealthOf,
  nextPhase,
  type Phase,
  type Player,
  POWER_TO_FILL,
  watchOf,
} from "@nelcota/game";

import { createAilmentPlate } from "../hud/ailment/ailment-plate";
import { createComboSign } from "../hud/combo/combo-sign";
import { createComboCounter } from "../hud/combo/count-combo";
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
import { findPart, setCover, setText } from "../hud/page";
import { createFallNotice } from "../hud/rebirth/fall-notice";
import { createWatchLine } from "../hud/rebirth/watch-line";
import { createSkillBar } from "../hud/skill-bar";
import type { ControlParts } from "../input/controls";
import { sizeOf } from "../scene/enemies/enemy-looks";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";
import { createGuide, findGoal } from "./guide";
import type { ShownFriend, ShownMatch } from "./match/shown-match";
import { findFallStage, findRescuePlace } from "./rescue";

/** From the feet of an enemy to its bar: the body, which may be a big one, and a little air. */
const BODY_METERS = 1.3;
const AIR_METERS = 0.8;

/** From the feet to the head of a dummy, and the most of the bark of a tree. */
const DUMMY_METERS = 1.7;

/** From the feet of a friend to their name. */
const FRIEND_METERS = 2.7;

type ShowPart = (match: ShownMatch) => void;

export interface Hud {
  /** A small part of the first map, on each picture before a match. */
  prepare: () => void;
  /** Somebody has just entered a match. */
  start: () => void;
  /** The seconds are the ones since the last picture. */
  show: (match: ShownMatch, sight: Sight, seconds: number) => void;
}

/** How much of the bar of the health a barrier covers. */
function coverOf({ hero, barrier }: Pick<Player, "hero" | "barrier">): number {
  return Math.min((barrier?.health ?? 0) / FULL_HEALTHS[hero], 1);
}

/** What this page looks at. */
interface Sight {
  /** The foe that the aim is locked on. */
  readonly locked: Foe | null;
  /** The friend that who fell follows. Null for the own body. */
  readonly watched: ShownFriend | null;
}

interface HudActions {
  /** Who fell asked for another friend. */
  onTurn: (places: 1 | -1) => void;
}

/** The health, the strength of the sword of the sky, the stamina, the ailment, the skills and what happens with who fell. */
function createPlayerParts(me: string, buttons: ControlParts["buttons"]): ShowPart {
  const healthBar = findPart("health");
  const health = createMeter(healthBar);
  const cover = findPart("cover");
  const power = createMeter(findPart("power"));
  const stamina = createMeter(findPart("stamina"));
  const showAilment = createAilmentPlate(findPart("ailment"));
  const showSkills = createSkillBar(buttons);
  const showNotice = createFallNotice();

  return (match) => {
    const { player, friends, hope } = match;
    const { hero, rebirths } = player;
    const stage = findFallStage(match);

    health.show(player.health, FULL_HEALTHS[player.hero], mostHealthOf(player));
    setCover(healthBar, coverOf(player));
    setText(cover, player.barrier === null ? "" : `+${Math.ceil(player.barrier.health)}`);
    power.show(player.power, POWER_TO_FILL[player.hero]);
    stamina.show(player.stamina, FULL_STAMINAS[player.hero]);
    showAilment(player);
    showSkills(player, match.paperBombs.filter(({ owner }) => owner === me).length);
    showNotice(
      stage === null
        ? null
        : {
            stage,
            hope,
            hero,
            rebirths,
            inFinale: match.finale !== null,
            isAlone: friends.length === 0,
          },
    );
  };
}

/** Around the body of who the aim is locked on. */
function placeLock(camera: GameCamera, foe: Foe): LockPlace {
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
): {
  start: () => void;
  show: (match: ShownMatch, locked: Foe | null, eyes: GroundPoint) => void;
} {
  const targets = createTargetPicker(me);
  const showTarget = createTargetFrame();
  const showBars = createFoeBars(findPart("foe-bars"));
  const showLock = createLockMark(findPart("lock-mark"));
  const showRetreats = createRetreatSigns(findPart("retreat-signs"));

  return {
    start: targets.start,
    show({ events, enemies, hope }, locked, eyes) {
      const wounded = enemies.filter(
        (enemy) => isInReach(enemy) && enemy.health < fullHealthOf(enemy),
      );

      const fought = targets.pick(events, enemies, eyes);
      const lockedEnemy = locked !== null && isEnemy(locked) ? locked : null;

      const healing = hope.canBossesHeal
        ? wounded.filter((enemy) => watchOf(enemy) === "retreating")
        : [];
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
    const shown = friends.map((friend) => {
      const { id, nickname, isAway, hero, x, z } = friend;

      return {
        id,
        nickname,
        isAway,
        isDown: friend.action.kind === "fallen",
        hero,
        share: friend.health / FULL_HEALTHS[hero],
        gone: 1 - mostHealthOf(friend) / FULL_HEALTHS[hero],
        cover: coverOf(friend),
        place: placeOnScreen(camera, { x, y: floorHeightAt({ x, z }) + FRIEND_METERS, z }),
      };
    });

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
  prepare: () => void;
  start: () => void;
  show: (match: ShownMatch, goal: GroundPoint | null, watched: ShownFriend | null) => void;
}

/** The map of the surroundings, the whole one and the name of the place. */
function createMapParts(): MapParts {
  const here = findPart("here");
  const picture = createMapPicture();
  const drawMinimap = createMinimap(findCanvas("minimap"), picture.canvas);
  const worldMap = createWorldMap(findCanvas("whole-map"), picture.canvas);
  let phase: Phase | null = null;

  return {
    prepare() {
      picture.prepare(1);
    },
    start() {
      phase = null;
    },
    show(match, goal, watched) {
      const { phase: now, player, enemies, friends } = match;
      const foes = enemies.filter(isInReach);

      // Another scenery, to discover from the beginning.
      if (now !== phase) {
        phase = now;
        picture.paint(now);
        worldMap.start(now);
      }

      picture.prepare(nextPhase(now) ?? now);

      const others = friends.filter((friend) => friend !== watched);
      const view = {
        player: watched ?? player,
        foes,
        friends: watched === null ? others : [...others, player],
        goal,
        rescue: findRescuePlace(match),
      };

      drawMinimap(view);
      worldMap.show(view);
      setText(here, nameOfPlaceAt(view.player));
    },
  };
}

/** Everything over the game. It writes in the page only what changed. */
export function createHud(
  me: string,
  camera: GameCamera,
  buttons: ControlParts["buttons"],
  { lessons, onTurn }: HudActions & { lessons: Lessons },
): Hud {
  const showPlayer = createPlayerParts(me, buttons);
  const foes = createFoeParts(me, camera);
  const combo = createComboCounter(me);
  const showCombo = createComboSign();
  const showFriends = createFriendParts(camera);
  const map = createMapParts();
  const guide = createGuide(me, camera, lessons);
  const showWatched = createWatchLine(onTurn);

  return {
    prepare: map.prepare,
    start() {
      foes.start();
      combo.start();
      map.start();
      guide.start();
    },
    show(match, { locked, watched }, seconds) {
      const goal = findGoal(match);
      const eyes = watched ?? match.player;

      showPlayer(match);
      foes.show(match, locked, eyes);
      showCombo(combo.count(match.events, seconds));
      showFriends(match);
      map.show(match, goal, watched);
      guide.show(match, goal, eyes);
      showWatched(
        watched === null
          ? null
          : { nickname: watched.nickname, hasOthers: match.friends.length > 1 },
      );
    },
  };
}
