import type { Horde } from "../enemies/horde";
import type { Fight } from "../fight";
import type { MatchEvent } from "../match-event";
import { arriveAt } from "../players/arrival";
import { placePlayer } from "../players/player";
import { isFallen } from "../players/vitals/health";
import { hearthOf, REBIRTH } from "../rebirth/hearth";
import { stepsIn } from "../time";
import { keepOffTrunk } from "./trunk";

/** The last phase wakes its boss without a ritual and brings everyone back for the ending. */
export function advanceGoals(
  fight: Pick<Fight, "progress" | "players" | "place" | "ritual">,
  horde: Horde,
  events: MatchEvent[],
): void {
  const { progress, players } = fight;
  if (progress.finale === null) {
    fight.ritual.step(players, horde, events);

    return;
  }

  const standing = [...players.values()].filter((player) => !isFallen(player));
  const stage = progress.stepFinale(standing);

  keepOffTrunk(players, progress.finale);

  if (stage === "waking") {
    horde.callLast();
  }

  // Nobody misses the end on the ground. It costs no rebirth.
  const risen = stage === "seed" ? [...players].filter(([, one]) => isFallen(one)) : [];

  for (const [id, player] of risen) {
    const born = placePlayer(arriveAt(hearthOf(progress.phase), [...players.values()]), player);
    fight.place(id, { ...born, safeSteps: stepsIn(REBIRTH.safeSeconds) });
    events.push({ kind: "rose", who: id, x: born.x, z: born.z });
  }
}
