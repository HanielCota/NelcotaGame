import {
  type Command,
  type Dummy,
  type Enemy,
  floorHeightAt,
  isInReach,
  reachOfSkill,
  type SkillReach,
} from "@nelcota/game";

import { findPart } from "../hud/page";
import { type ControlParts, type Controls, listenToControls } from "../input/controls";
import { loadHeroine } from "../scene/characters/heroine";
import { createFightView, type FightView } from "../scene/combat";
import { createMeadow } from "../scene/meadow";
import { GameCamera } from "../scene/view/camera";
import { openGameView } from "../scene/view/game-view";
import { createWake } from "../scene/water/wake";
import { createBattleCursor } from "./battle-cursor";
import { createFightTexts } from "./fight-texts";
import { findTarget } from "./find-target";
import { createHud } from "./hud";
import { ME, type PlayedMatch, type ShownMatch, type ShownPlayer } from "./match/shown-match";
import { followPlaceLinks } from "./place-links";
import { createGatheringView } from "./room/gathering-view";
import { createRoom } from "./room/room";

const LOAD_ERROR = "Não foi possível abrir a campina. Recarregue a página para tentar de novo.";
const LOST_ERROR = "A placa de vídeo parou de responder. Recarregue a página para voltar.";

type FightAim = Parameters<FightView["show"]>[1];

const NO_AIM: FightAim = { reach: null, foes: [] };

function findButtons(): ControlParts["buttons"] {
  return {
    swing: findPart("swing"),
    dodge: findPart("dodge"),
    whirlwind: findPart("whirlwind"),
    dash: findPart("dash"),
    skySword: findPart("sky-sword"),
    parry: findPart("parry"),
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

/** What the person of this page does in the match, and what they see of it. */
function createPlay(
  { box, camera, controls }: { box: HTMLElement; camera: GameCamera; controls: Controls },
  buttons: ControlParts["buttons"],
  drawMatch: (match: ShownMatch, seconds: number, aim: FightAim) => void,
): ShowMatch {
  const hud = createHud(ME, camera, buttons);
  const showTexts = createFightTexts(findPart("fight-texts"), camera, ME);
  const showAim = createBattleCursor(box, camera, controls.readAim);
  let feet = 0;
  let played: PlayedMatch | null = null;

  return (match, seconds) => {
    if (match !== played) {
      played = match;
      hud.start();
    }

    // The camera never turns, so the right of the screen is always the east.
    const { right, down } = controls.readWalk();
    const command: Command = {
      walk: { x: right, z: down },
      target: findTarget(controls.readAim(), box, camera, feet),
      wants: controls.takeWants(),
    };
    const shown = match.advance(command, seconds);
    const { player, dummies, enemies, events } = shown;
    const foes = [...dummies, ...enemies.filter(isInReach)];

    feet = floorHeightAt(player);
    drawMatch(shown, seconds, { reach: findReach(controls, player, command, foes), foes });
    camera.zoom(controls.takeZoom());
    camera.goWith(player);

    hud.show(shown);
    showTexts(events, player);
    showAim(player, foes, seconds);
  };
}

async function start(): Promise<void> {
  const status = findPart("status");

  try {
    const box = findPart("game");
    const camera = new GameCamera();
    const room = createRoom();
    const buttons = findButtons();
    const controls = listenToControls({ box, stick: findPart("stick"), buttons });

    followPlaceLinks(findPart("places"), (place) => {
      if (room.stage.kind === "playing") {
        room.stage.match.travel(place);
      }
    });

    const wake = createWake();
    const [meadow, createHeroine] = await Promise.all([createMeadow(), loadHeroine()]);
    const heroine = createHeroine();
    const fight = await createFightView({ me: ME, heroine, createHeroine, camera });

    function drawMatch(shown: ShownMatch, seconds: number, aim: FightAim): void {
      heroine.show(shown.player, seconds);
      fight.show(shown, aim, seconds);
      wake.show(shown.player, seconds);
    }

    const play = createPlay({ box, camera, controls }, buttons, drawMatch);
    const gather = createGatheringView(camera, findPart("lobby"), room.screen.placeSpots);

    camera.isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;

    await openGameView(box, {
      objects: [meadow, heroine.object, fight.object, wake.object],
      camera,
      onFrame(seconds) {
        const { stage } = room;

        if (stage.kind === "playing") {
          play(stage.match, seconds);

          return;
        }

        controls.takeWants(); // what was pressed before the match does not count in it
        drawMatch(gather(stage.seats, stage.you), seconds, NO_AIM);
      },
      onLost() {
        status.textContent = LOST_ERROR;
      },
    });
    status.textContent = "";
    room.open();
  } catch (error) {
    console.error(error);
    status.textContent = LOAD_ERROR;
  }
}

await start();
