import type { GroundPoint } from "@nelcota/game";

import { chooseAmbience, chooseMusic } from "./background";
import type { Cue, HeardMatch } from "./cue";
import { chooseCues, hearFrom } from "./cues";
import { createFinaleEar } from "./finale-ear";
import { createFootsteps } from "./footsteps";
import { createMixer, type Mixer, type Volumes } from "./mixer/mixer";
import { MoveEar } from "./moves";

/** The skills are left out, because each one already has its own sound. */
const PAGE_BUTTONS = "button:not(.skill)";

const FRIEND_MOVE_SHARE = 0.6;

export interface GameSound {
  /** What happened in the match since the last picture. */
  play: (match: HeardMatch, seconds: number) => void;
  /** Nobody is in a match. */
  rest: () => void;
  setVolumes: (volumes: Volumes) => void;
  /** A window is open over the game. */
  setQuiet: (isQuiet: boolean) => void;
}

const SILENCE: GameSound = {
  play: () => undefined,
  rest: () => undefined,
  setVolumes: () => undefined,
  setQuiet: () => undefined,
};

function openMixer(volumes: Volumes): Mixer | null {
  try {
    return createMixer(volumes);
  } catch (error) {
    console.warn("This browser did not open the sound, so the game is silent.", error);

    return null;
  }
}

/** The moves of everybody, each one from where they are. */
function createMoveEars(me: string): (match: HeardMatch) => Cue[] {
  const ears = new Map<string, MoveEar>();

  return ({ player, friends }) => {
    for (const id of ears.keys()) {
      if (id !== me && !friends.some((friend) => friend.id === id)) {
        ears.delete(id);
      }
    }

    return [{ ...player, id: me }, ...friends].flatMap((body) => {
      const { id, x, z } = body;
      const ear = ears.get(id) ?? new MoveEar();
      const cue = ear.hear(body);

      ears.set(id, ear);

      if (cue === null) {
        return [];
      }

      return [{ ...cue, spot: { x, z }, share: id === me ? 1 : FRIEND_MOVE_SHARE }];
    });
  };
}

function connectGame(mixer: Mixer, me: string): GameSound {
  const hearMoves = createMoveEars(me);
  const hasStepped = createFootsteps();
  const hearFinale = createFinaleEar();
  let isReadyForBoss = false;

  function play({ name, spot, share = 1, waitSeconds = 0 }: Cue, ear: GroundPoint): void {
    const heard = spot === undefined ? { side: 0, share: 1 } : hearFrom(ear, spot);

    mixer.playEffect(name, { side: heard.side, share: heard.share * share, waitSeconds });
  }

  document.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest(PAGE_BUTTONS) !== null) {
      mixer.playEffect("press", { side: 0, share: 1, waitSeconds: 0 });
    }
  });

  return {
    play(match, seconds) {
      const { player, ear = player } = match;

      for (const cue of [...hearMoves(match), ...chooseCues(match, me), ...hearFinale(match)]) {
        play(cue, ear);
      }

      if (hasStepped(player, seconds)) {
        play({ name: "step" }, player);
      }

      if (!isReadyForBoss) {
        isReadyForBoss = true;
        mixer.prepareMusic("boss");
      }

      mixer.playMusic(chooseMusic(match));
      mixer.playAmbience(chooseAmbience(ear));
    },
    rest() {
      mixer.playMusic("theme");
      mixer.playAmbience(null);
    },
    setVolumes: mixer.setVolumes,
    setQuiet: mixer.setQuiet,
  };
}

/** The music, the places and the blows, as who is called `me` hears them. */
export function createGameSound(volumes: Volumes, me: string): GameSound {
  const mixer = openMixer(volumes);

  return mixer === null ? SILENCE : connectGame(mixer, me);
}
