import {
  type Command,
  type Foe,
  type GroundPoint,
  isLastBoss,
  reachOfSkill,
  type SkillReach,
  STANDING,
  STEP_SECONDS,
} from "@nelcota/game";

import { createGameSound, type GameSound } from "../audio/game-sound";
import { createBlessings } from "../hud/blessings/blessings";
import { type Lessons } from "../hud/guide/first-steps-panel";
import { createDress, type Dressed } from "../hud/heroes/dress";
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
import type { TakenBody } from "../scene/pets/carry";
import { createPets } from "../scene/pets/pets";
import { GameCamera } from "../scene/view/camera";
import { openGameView } from "../scene/view/game-view";
import type { Setting } from "../scene/view/weather";
import { createWakes } from "../scene/water/wake";
import { createAiming } from "./aim/aiming";
import { createBattleCursor, findHelped } from "./aim/battle-cursor";
import { createFightTexts } from "./fight-texts";
import { glanceAt } from "./glance";
import { createHud } from "./hud";
import { offerInstall } from "./install/offer";
import { foesOf } from "./match/online-moment";
import { ME, type PlayedMatch, type ShownMatch, type ShownPlayer } from "./match/shown-match";
import { createStillMatch } from "./match/still-match";
import { recovery } from "./monitoring/recovery";
import { forgetOldChoices } from "./profile/forget-old-choices";
import { type Keeping, PreferenceDesk } from "./profile/preferences";
import { Room, type Stage } from "./room/room";
import { Spectator } from "./spectator";

const LOAD_ERROR = "Não foi possível abrir a campina. Recarregue a página para tentar de novo.";

/** What the settings say about where the choices stay. */
const KEEPING: Readonly<Record<Keeping, string>> = {
  kept: "Cada escolha vale na hora e fica guardada na sua conta.",
  lost: "O servidor não respondeu. As escolhas valem até você fechar a página.",
  signedOut: "Cada escolha vale na hora. Entre na conta para guardar.",
};

/** The share of the loading that is waiting for files. The rest prepares the scene. */
const FILES_SHARE = 0.7;

/** Who plays, as the buttons and the pictures of the page have to show them. */
function dressedAs({ player: { hero, outfit, form } }: ShownMatch): Dressed {
  return { hero, outfit, stage: form?.stage ?? "katana" };
}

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
    form: findPart("form"),
    clones: findPart("clones"),
    bomb: findPart("bomb"),
  };
}

/** What the skill that is being aimed would touch now. Who fell uses none. */
function findReach(
  { readAimedSkill }: Controls,
  player: ShownPlayer,
  command: Command,
  foes: readonly Foe[],
): SkillReach | null {
  const skill = readAimedSkill();

  if (skill === null || player.action.kind === "fallen") {
    return null;
  }

  return reachOfSkill(player, skill, command, foes);
}

/** Who the cats carry to the campfire now. */
function findTaken({ player, friends, hope }: ShownMatch): TakenBody | null {
  const { haul } = hope;

  if (haul === null) {
    return null;
  }

  const body = haul.who === ME ? player : friends.find(({ id }) => id === haul.who);

  return body === undefined
    ? null
    : {
        id: haul.who,
        x: body.x,
        z: body.z,
        heading: body.heading,
        seconds: haul.steps * STEP_SECONDS,
      };
}

interface Play {
  /** On each picture before a match. */
  prepare: () => void;
  show: (match: PlayedMatch, seconds: number) => void;
}

function situationOf(stage: Stage): Situation {
  if (stage.kind === "gathering") {
    return "gathering";
  }

  return stage.match.isShared ? "together" : "alone";
}

/** Asks for nothing while a window covers the game. */
function readCommand(
  controls: Controls,
  aim: Pick<Command, "target" | "lockedOn">,
  isCovered: boolean,
): Command {
  const wants = controls.takeWants();

  if (isCovered) {
    return STANDING;
  }

  // The camera never turns, so the right of the screen is always the east.
  const { right, down } = controls.readWalk();

  return {
    walk: { x: right, z: down },
    isSprinting: controls.isSprinting(),
    ...aim,
    wants,
  };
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
): Play {
  const spectator = new Spectator();
  const hud = createHud(ME, camera, buttons, {
    lessons,
    onTurn(places) {
      spectator.turn(places);
    },
  });
  const showTexts = createFightTexts(findPart("fight-texts"), camera, ME);
  const showAim = createBattleCursor(box, camera, controls.readAim);
  const aiming = createAiming(box, camera, controls);
  let played: PlayedMatch | null = null;
  const showBlessings = createBlessings((blessing) => played?.bless(blessing));

  function show(match: PlayedMatch, seconds: number): void {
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
    const { player, events } = shown;
    const foes = foesOf(shown);
    const locked = aiming.follow(player, foes);
    const watched = spectator.follow(shown, command.walk.x);
    const eyes = watched ?? player;

    controls.playWith(player.hero);
    match.watch(watched?.id ?? null);
    drawMatch(shown, eyes, seconds, {
      aimed: showAim(player, foes, locked, seconds) ?? findHelped(player, command, foes),
      reach: findReach(controls, player, command, foes),
      foes,
    });
    camera.isStill = !hasShake;
    camera.zoom(controls.takeZoom());

    const glance = glanceAt(eyes, shown);

    camera.widening = glance.widening;
    camera.goWith(glance.eyes);

    hud.show(shown, { locked, watched }, seconds);
    showBlessings(player.gifts, controls.takePick(player.gifts.offer.length > 0));
    showTexts({ events, player, hasNumbers }, seconds);
  }

  return { prepare: hud.prepare, show };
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
    wings: findPart("wings"),
    onMenu: openMenu,
    onMap() {
      if (room.stage.kind === "playing") {
        findPart("world-map").togglePopover();
      }
    },
    onChat: room.talk.write,
  });

  function openMenu(): void {
    controls.letGo();
    menu.open(situationOf(room.stage));
  }

  listenToMenuButton(openMenu, () => room.stage.kind === "playing");

  return { menu, controls };
}

/** The eyes are where the screen looks: at who plays or, on the ground, at a friend. */
type DrawMatch = (shown: ShownMatch, eyes: GroundPoint, seconds: number, aim: FightAim) => void;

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
    drawMatch(still, still.player, 0, NO_AIM);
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
  play: Play,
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
      play.show(stage.match, seconds);

      return;
    }

    play.prepare();
    sound.rest();
    controls.takeWants(); // what was pressed before the match does not count in it
    dress(stage);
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
    const readTeamEffects = (): boolean => menu.readSettings().hasTeamEffects;
    const fight = createFightView({ me: ME, createCharacter, camera, readTeamEffects });
    const sound = createGameSound(menu.readSettings(), ME);

    const drawMatch: DrawMatch = (shown, eyes, seconds, aim) => {
      setting = settingOf(shown, setting, seconds);
      dress(dressedAs(shown));
      fight.show(shown, aim, seconds);
      ending.show(endingOf(shown, setting), seconds);
      wakes.show([{ ...shown.player, id: ME }, ...shown.friends], seconds);

      const laugh = pets.show({ eyes, taken: findTaken(shown) }, seconds);

      sound.play({ ...shown, ear: eyes, laugh }, seconds);
    };

    const lessons = createLessons(preferences);
    const clear = createClearing(camera, drawMatch);
    const play = createPlay({ box, camera, controls, menu, lessons, room }, buttons, drawMatch);

    await openGameView(box, {
      objects: [fight.object, ending.object, wakes.object, pets.object],
      scenery: new Scenery(meadow),
      camera,
      isCovered: () => room.stage.kind === "gathering",
      readChoices: menu.readSettings,
      readSetting: () => setting,
      onFrame: createFrames({ room, menu, controls, sound, dress }, clear, play),
      onProgress(share) {
        loading.show(FILES_SHARE + share * (1 - FILES_SHARE));
      },
      onRecovery: recovery(controls, loading),
    });
    status.textContent = "";
    await room.open();
    loading.close();
  } catch (error) {
    console.error(error);
    window.dispatchEvent(new CustomEvent("game-open-failed", { detail: error }));
    status.textContent = LOAD_ERROR;
    loading.fail();
  }
}

if (process.env.NODE_ENV === "production" && window.isSecureContext) {
  offerInstall();
}

forgetOldChoices();
await start();
