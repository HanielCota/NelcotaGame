import { canAttackReach, type Command, foeOfAttack } from "@nelcota/game";

import type { MouseSpot } from "../../input/mouse";
import type { Aimed } from "../../scene/shown-fight";
import { type Body, findBodyAt, rememberAim } from "../../scene/view/aim";
import type { GameCamera } from "../../scene/view/camera";
import type { ShownPlayer } from "../match/shown-match";

type Attacker = Parameters<typeof canAttackReach>[0];

/** Writing the same value again would make the browser recalculate the styles. */
function tellStyles(box: HTMLElement, name: "aim" | "hero", value: string): void {
  if (box.dataset[name] !== value) {
    box.dataset[name] = value;
  }
}

function wordFor(aimed: Aimed | null): string {
  if (aimed === null) {
    return "free";
  }

  return aimed.isInReach ? "near" : "far";
}

/**
 * Who the attack would turn to by itself, so the person sees it before attacking. Null when it would
 * go to nobody.
 */
export function findHelped(
  player: Parameters<typeof foeOfAttack>[0] & Pick<ShownPlayer, "action">,
  command: Command,
  foes: readonly Body[],
): Aimed | null {
  const foe = player.action.kind === "fallen" ? null : foeOfAttack(player, command, foes);

  return foe === null ? null : { id: foe.id, isInReach: true };
}

/**
 * Tells the styles of the page what the mouse points at, in `data-aim`: "near" for who an
 * attack reaches, "far" for who it does not. In `data-hero` goes who attacks, because each one has
 * their weapon. It is read on every frame, because a foe may walk under a mouse that is still. A
 * locked aim points at its foe wherever the mouse is. It gives who is pointed at, or null.
 */
export function createBattleCursor(
  box: HTMLElement,
  { lens }: GameCamera,
  readAim: () => MouseSpot | null,
): (player: Attacker, foes: readonly Body[], locked: Body | null, seconds: number) => Aimed | null {
  const remember = rememberAim();

  function findAimed(foes: readonly Body[], seconds: number): Body | undefined {
    const spot = readAim();
    const found = spot === null ? null : findBodyAt(lens, spot, foes, box.getBoundingClientRect());
    const held = remember(found, seconds);

    return spot === null ? undefined : foes.find(({ id }) => id === held);
  }

  return (player, foes, locked, seconds) => {
    const foe = locked ?? findAimed(foes, seconds);
    const aimed = foe === undefined ? null : { id: foe.id, isInReach: canAttackReach(player, foe) };

    tellStyles(box, "aim", wordFor(aimed));
    tellStyles(box, "hero", player.hero);

    return aimed;
  };
}
