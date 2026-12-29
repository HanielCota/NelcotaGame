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
import { createFightView } from "../scene/combat";
import { createMeadow } from "../scene/meadow";
import { GameCamera } from "../scene/view/camera";
import { openGameView } from "../scene/view/game-view";
import { createWake } from "../scene/water/wake";
import { createBattleCursor } from "./battle-cursor";
import { createFightTexts } from "./fight-texts";
import { findTarget } from "./find-target";
import { followFriends } from "./friends";
import { createHud } from "./hud";
import { playLocalMatch } from "./match/local-match";
import { ME, type PlayedMatch, type ShownPlayer } from "./match/shown-match";
import { followPlaceLinks } from "./place-links";

const LOAD_ERROR = "Não foi possível abrir a campina. Recarregue a página para tentar de novo.";
const LOST_ERROR = "A placa de vídeo parou de responder. Recarregue a página para voltar.";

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

async function start(): Promise<void> {
  const status = findPart("status");

  try {
    const box = findPart("game");
    const camera = new GameCamera();
    let match: PlayedMatch = playLocalMatch("ranch");
    const buttons = findButtons();
    const controls = listenToControls({ box, stick: findPart("stick"), buttons });

    followPlaceLinks(findPart("places"), (place) => {
      match.travel(place);
    });

    const wake = createWake();
    const [meadow, createHeroine] = await Promise.all([createMeadow(), loadHeroine()]);
    const heroine = createHeroine();
    const fight = await createFightView({ me: ME, heroine, createHeroine, camera });
    const showHud = createHud(ME, camera, buttons);
    const showTexts = createFightTexts(findPart("fight-texts"), camera, ME);
    const showAim = createBattleCursor(box, camera, controls.readAim);
    let feet = 0;

    camera.isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;

    await openGameView(box, {
      objects: [meadow, heroine.object, fight.object, wake.object],
      camera,
      onFrame(seconds) {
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
        heroine.show(player, seconds);
        fight.show(shown, { reach: findReach(controls, player, command, foes), foes }, seconds);
        wake.show(player, seconds);
        camera.zoom(controls.takeZoom());
        camera.goWith(player);

        showHud(shown);
        showTexts(events, player);
        showAim(player, foes, seconds);
      },
      onLost() {
        status.textContent = LOST_ERROR;
      },
    });
    status.textContent = "";
    followFriends((next) => {
      match = next;
    });
  } catch (error) {
    console.error(error);
    status.textContent = LOAD_ERROR;
  }
}

await start();
