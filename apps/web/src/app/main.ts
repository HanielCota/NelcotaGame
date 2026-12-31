import {
  type Command,
  type Dummy,
  type Enemy,
  isInReach,
  isLastBoss,
  reachOfSkill,
  type SkillReach,
  STANDING,
} from "@nelcota/game";

import { createGameSound, type GameSound } from "../audio/game-sound";
import { createBlessings } from "../hud/blessings/blessings";
import { type Lessons } from "../hud/guide/first-steps-panel";
import { createDress } from "../hud/heroes/dress";
import { createLoadingScreen } from "../hud/loading/loading-screen";
import { createMenu, type Menu, type Situation } from "../hud/menu/menu";
import { findPart } from "../hud/page";
import { createIndicators } from "../hud/performance/indicators";
import { type ControlParts, type Controls, listenToControls } from "../input/controls";
import { connectToProfile, type ProfileLine } from "../network/profile";
import { findProfile } from "../network/server-address";
import { type CreateCharacter, loadCast } from "../scene/characters/cast";
import { type FightView, loadFight } from "../scene/combat";
import { loadFiles } from "../scene/files";
import { createFinaleView, type FinaleView, type ShownEnding } from "../scene/finale/finale-view";
import { createMeadow } from "../scene/lands/meadow";
import { Scenery } from "../scene/lands/scenery";
import { createPets } from "../scene/pets/pets";
import { GameCamera } from "../scene/view/camera";
import { openGameView } from "../scene/view/game-view";
import type { Setting } from "../scene/view/weather";
import { createWakes } from "../scene/water/wake";
import { createAiming } from "./aim/aiming";
import { createBattleCursor, findHelped } from "./aim/battle-cursor";
import { createFightTexts } from "./fight-texts";
import { createHud } from "./hud";
import { offerInstall } from "./install/offer";
import { ME, type PlayedMatch, type ShownMatch, type ShownPlayer } from "./match/shown-match";
import { createStillMatch } from "./match/still-match";
import { forgetOldChoices } from "./profile/forget-old-choices";
import { type Keeping, PreferenceDesk } from "./profile/preferences";
import { Room, type Stage } from "./room/room";

const LOAD_ERROR = "Não foi possível abrir a campina. Recarregue a página para tentar de novo.";

/** What the settings say about where the choices stay. */
const KEEPING: Readonly<Record<Keeping, string>> = {
  kept: "Cada escolha vale na hora e fica guardada na sua conta.",
  lost: "O servidor não respondeu. As escolhas valem até você fechar a página.",
  signedOut: "Cada escolha vale na hora. Entre na conta para guardar.",
};

/** The share of the loading that is waiting for files. The rest prepares the scene. */
const FILES_SHARE = 0.7;

type FightAim = Parameters<FightView["show"]>[1];

const NO_AIM: FightAim = { aimed: null, reach: null, foes: [] };

function findButtons(): ControlParts["buttons"] {
  return {
    swing: findPart("swing"),
    dodge: findPart("dodge"),
    whirlwind: findPart("whirlwind"),
    dash: findPart("dash"),
    skySword: findPart("sky-sword"),
    parry: findPart("parry"),
    drink: findPart("drink"),
    rise: findPart("rise"),
  };
}

/** What the skill that is being aimed would touch now. Who fell uses none. */
function findReach(
  { readAimedSkill }: Controls,
  player: ShownPlayer,
  command: Command,
  foes: readonly (Dummy | Enemy)[],
): SkillReach | null {
  const skill = readAimedSkill();

  if (skill === null || player.action.kind === "fallen") {
    return null;
  }

  return reachOfSkill(player, skill, command, foes);
}

type ShowMatch = (match: PlayedMatch, seconds: number) => void;

function situationOf(stage: Stage): Situation {
  if (stage.kind === "gathering") {
    return "gathering";
  }

  return stage.match.isShared ? "together" : "alone";
}

/** Asks for nothing while a window covers the game. Only who fell may still rise, over it. */
function readCommand(
  controls: Controls,
  aim: Pick<Command, "target" | "lockedOn">,
  isCovered: boolean,
): Command {
  const wants = controls.takeWants();

  if (isCovered) {
    return { ...STANDING, wants: wants.filter((want) => want === "rise") };
  }

  // The camera never turns, so the right of the screen is always the east.
  const { right, down } = controls.readWalk();

  return { walk: { x: right, z: down }, isSprinting: controls.isSprinting(), ...aim, wants };
}

interface PlayParts {
  box: HTMLElement;
  camera: GameCamera;
  controls: Controls;
  menu: Menu;
  lessons: Lessons;
  /** The results of a match that was won cover it. */
  room: Pick<Room, "isCelebrating">;
}

/** What the person of this page does in the match, and what they see of it. */
function createPlay(
  { box, camera, controls, menu, lessons, room }: PlayParts,
  buttons: ControlParts["buttons"],
  drawMatch: DrawMatch,
): ShowMatch {
  const hud = createHud(ME, camera, buttons, lessons);
  const showTexts = createFightTexts(findPart("fight-texts"), camera, ME);
  const showAim = createBattleCursor(box, camera, controls.readAim);
  const aiming = createAiming(box, camera, controls);
  let played: PlayedMatch | null = null;
  const showBlessings = createBlessings((blessing) => played?.bless(blessing));

  return (match, seconds) => {
    if (match !== played) {
      played = match;
      hud.start();
      aiming.start();
    }

    const isCovered = menu.isOpen() || room.isCelebrating;

    // Alone, the match waits exactly as it was.
    if (isCovered && !match.isShared) {
      return;
    }

    const command = readCommand(controls, aiming.read(isCovered), isCovered);
    const { hasShake, hasNumbers } = menu.readSettings();
    const shown = match.advance(command, seconds);
    const { player, dummies, enemies, events } = shown;
    const foes = [...dummies, ...enemies.filter(isInReach)];
    const locked = aiming.follow(player, foes);

    drawMatch(shown, seconds, {
      aimed: showAim(player, foes, locked, seconds) ?? findHelped(player, command, foes),
      reach: findReach(controls, player, command, foes),
      foes,
    });
    camera.isStill = !hasShake;
    camera.zoom(controls.takeZoom());
    camera.goWith(player);

    hud.show(shown, locked, seconds);
    showBlessings(player.gifts, controls.takePick(player.gifts.offer.length > 0));
    showTexts(events, player, hasNumbers);
  };
}

/** Everything but the Esc key that opens the menu. */
function listenToMenuButton(openMenu: () => void, isPlaying: () => boolean): void {
  const button = findPart("menu-button");

  button.addEventListener("click", openMenu);
  // The mouse does not take the focus from the game, or the next Space would press this again.
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  // In the full screen the browser keeps the Esc for itself, so leaving it also opens the menu.
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === null && isPlaying()) {
      openMenu();
    }
  });
}

/** Every way to ask for something. The menu and the controls know each other: Esc opens it, and it lets go of them. */
function createInputs(
  box: HTMLElement,
  buttons: ControlParts["buttons"],
  room: Room,
  preferences: PreferenceDesk,
): { menu: Menu; controls: Controls } {
  const menu = createMenu({
    onLeave() {
      room.leaveMatch();
    },
    onChoose(choice) {
      preferences.change(choice);
    },
  });

  preferences.follow((chosen, keeping) => {
    menu.showSettings(chosen, KEEPING[keeping]);
  });

  const controls = listenToControls({
    box,
    stick: findPart("stick"),
    buttons,
    onMenu: openMenu,
    onMap() {
      if (room.stage.kind === "playing") {
        findPart("world-map").togglePopover();
      }
    },
  });

  function openMenu(): void {
    controls.letGo();
    menu.open(situationOf(room.stage));
  }

  listenToMenuButton(openMenu, () => room.stage.kind === "playing");

  return { menu, controls };
}

type DrawMatch = (shown: ShownMatch, seconds: number, aim: FightAim) => void;

/**
 * Takes away what is left of the last match, once, and puts the camera where the next one begins.
 * The screens before a match cover all of it.
 */
function createClearing(camera: GameCamera, drawMatch: DrawMatch): (isPlaying: boolean) => void {
  let isClear = false;

  return (isPlaying) => {
    if (isPlaying || isClear) {
      isClear = !isPlaying;

      return;
    }

    const still = createStillMatch();

    isClear = true;
    camera.jumpTo(still.player);
    drawMatch(still, 0, NO_AIM);
  };
}

/** Everything that comes from files, at the same time. */
async function loadScene(): Promise<{
  meadow: Awaited<ReturnType<typeof createMeadow>>;
  createCharacter: CreateCharacter;
  createFightView: Awaited<ReturnType<typeof loadFight>>;
  ending: FinaleView;
}> {
  const [meadow, createCharacter, createFightView, ending] = await Promise.all([
    createMeadow(),
    loadCast(),
    loadFight(),
    createFinaleView(),
  ]);

  return { meadow, createCharacter, createFightView, ending };
}

/** The boss that ends the phase, also when it already fell. */
function findLastBoss({ enemies }: ShownMatch): ShownMatch["enemies"][number] | undefined {
  return enemies.find(({ kind }) => isLastBoss(kind));
}

/** Where the match is now. Every page counts the rest by itself, since the last boss fell. */
function settingOf(shown: ShownMatch, before: Setting, seconds: number): Setting {
  const { phase, finale, defeatedBosses } = shown;
  const isResting = defeatedBosses.some((boss) => isLastBoss(boss));

  return {
    phase,
    finale,
    restSeconds: isResting ? (before.restSeconds ?? 0) + seconds : null,
    part: findLastBoss(shown)?.part ?? 1,
  };
}

/** What the chestnuts, the trees and the last phase need of the match. */
function endingOf(shown: ShownMatch, setting: Setting): ShownEnding {
  const { player } = shown;
  const last = findLastBoss(shown);

  return {
    ...setting,
    last: last ?? player,
    eyes: player,
    calling: last?.action.kind === "hanging" ? last.perch : null,
  };
}

/** The first steps are shown until the account says that the person knows them. */
function createLessons(preferences: PreferenceDesk): Lessons {
  return {
    wereLearned: () => preferences.now.hasLearnedSteps === true,
    onLearned() {
      preferences.change({ hasLearnedSteps: true });
    },
  };
}

function openPreferences(profiles: ProfileLine): PreferenceDesk {
  const preferences = new PreferenceDesk(profiles);

  // The last thing that a page always hears, also on a phone that closes it later.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      preferences.leave().catch(console.error);
    }
  });

  return preferences;
}

interface FrameParts {
  room: Pick<Room, "stage">;
  menu: Menu;
  controls: Controls;
  sound: GameSound;
  dress: ReturnType<typeof createDress>;
}

/** What each picture needs, in a match or in the screens before it. */
function createFrames(
  { room, menu, controls, sound, dress }: FrameParts,
  clear: (isPlaying: boolean) => void,
  play: ShowMatch,
): (seconds: number, nowMs: number) => void {
  const showIndicators = createIndicators();

  return (seconds, nowMs) => {
    const { stage } = room;
    const settings = menu.readSettings();

    showIndicators(settings, nowMs, stage.kind === "playing" ? stage.readPing : null);
    sound.setVolumes(settings);
    sound.setQuiet(menu.isOpen());
    clear(stage.kind === "playing");

    if (stage.kind === "playing") {
      play(stage.match, seconds);

      return;
    }

    sound.rest();
    controls.takeWants(); // what was pressed before the match does not count in it
    dress(stage.hero, stage.outfit);
  };
}

async function start(): Promise<void> {
  const status = findPart("status");
  const loading = createLoadingScreen();

  try {
    const box = findPart("game");
    const camera = new GameCamera();
    const profiles = connectToProfile(findProfile(location));
    const preferences = openPreferences(profiles);
    const room = new Room(profiles, preferences);
    const buttons = findButtons();
    const { menu, controls } = createInputs(box, buttons, room, preferences);

    let setting: Setting = { phase: 1, restSeconds: null, finale: null, part: 1 };
    const wakes = createWakes();
    const pets = createPets();
    const dress = createDress();
    const files = await loadFiles(loadScene, (share) => {
      loading.show(share * FILES_SHARE);
    });
    const { meadow, createCharacter, createFightView, ending } = files;
    const fight = createFightView({ me: ME, createCharacter, camera });
    const sound = createGameSound(menu.readSettings(), ME);

    function drawMatch(shown: ShownMatch, seconds: number, aim: FightAim): void {
      setting = settingOf(shown, setting, seconds);
      dress(shown.player.hero, shown.player.outfit);
      fight.show(shown, aim, seconds);
      ending.show(endingOf(shown, setting), seconds);
      wakes.show([{ ...shown.player, id: ME }, ...shown.friends], seconds);
      sound.play({ ...shown, laugh: pets.show(shown.player, seconds) }, seconds);
    }

    const lessons = createLessons(preferences);
    const clear = createClearing(camera, drawMatch);
    const play = createPlay({ box, camera, controls, menu, lessons, room }, buttons, drawMatch);

    await openGameView(box, {
      objects: [fight.object, ending.object, wakes.object, pets.object],
      scenery: new Scenery(meadow),
      camera,
      isCovered: () => room.stage.kind === "gathering",
      readQuality: () => menu.readSettings().quality,
      readSetting: () => setting,
      onFrame: createFrames({ room, menu, controls, sound, dress }, clear, play),
      onProgress(share) {
        loading.show(FILES_SHARE + share * (1 - FILES_SHARE));
      },
      onRecovery(state) {
        controls.letGo();
        loading.showRecovery(state);
      },
    });
    status.textContent = "";
    await room.open();
    loading.close();
  } catch (error) {
    console.error(error);
    status.textContent = LOAD_ERROR;
    loading.fail();
  }
}

if (process.env.NODE_ENV === "production" && window.isSecureContext) {
  offerInstall();
}

forgetOldChoices();
await start();
