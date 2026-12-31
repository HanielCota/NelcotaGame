import { countFitted, FINALE_ALTAR, type FinaleStage } from "@nelcota/game";

import type { Cue, HeardMatch } from "./cue";

/** What sounds when each stage of the last phase begins. */
const STAGE_CUES: Readonly<Record<FinaleStage, readonly Cue[]>> = {
  altar: [],
  waking: [{ name: "totalEclipse", share: 0.7 }],
  fight: [],
  seed: [],
  bloom: [
    { name: "blessed", spot: FINALE_ALTAR },
    { name: "victory", waitSeconds: 1.4 },
  ],
};

/** The altar takes the chestnuts one by one, and each stage of the last phase begins only once. */
export function createFinaleEar(): (match: Pick<HeardMatch, "finale">) => Cue[] {
  let before: HeardMatch["finale"] = null;

  return ({ finale }) => {
    const last = before;

    before = finale;

    // Who has just arrived did not see it begin.
    if (finale === null || last === null) {
      return [];
    }

    const isFitted = finale.stage === "altar" && countFitted(finale) > countFitted(last);
    const fitted: Cue[] = isFitted ? [{ name: "powerFull", spot: FINALE_ALTAR }] : [];

    return finale.stage === last.stage ? fitted : [...STAGE_CUES[finale.stage]];
  };
}
