import { canAttackReach } from "@nelcota/game";

import type { MouseSpot } from "../input/mouse";
import { type Body, findBodyAt, rememberAim } from "../scene/view/aim";
import type { GameCamera } from "../scene/view/camera";

type Attacker = Parameters<typeof canAttackReach>[0];

/**
 * Tells the styles of the page what the mouse points at, in `data-aim`: "near" for who an
 * attack reaches, "far" for who it does not. It is read on every frame, because a foe may walk under a
 * mouse that is still.
 */
export function createBattleCursor(
  box: HTMLElement,
  { lens }: GameCamera,
  readAim: () => MouseSpot | null,
): (player: Attacker, foes: readonly Body[], seconds: number) => void {
  const remember = rememberAim();

  function judge(player: Attacker, foes: readonly Body[], seconds: number): string {
    const spot = readAim();
    const found = spot === null ? null : findBodyAt(lens, spot, foes, box.getBoundingClientRect());
    const held = remember(found, seconds);
    const foe = foes.find(({ id }) => id === held);

    if (spot === null || foe === undefined) {
      return "free";
    }

    return canAttackReach(player, foe) ? "near" : "far";
  }

  return (player, foes, seconds) => {
    const aim = judge(player, foes, seconds);

    // Writing the same value again would make the browser recalculate the styles.
    if (box.dataset["aim"] !== aim) {
      box.dataset["aim"] = aim;
    }
  };
}
