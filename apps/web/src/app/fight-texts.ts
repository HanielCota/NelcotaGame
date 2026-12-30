import { floorHeightAt, type GroundPoint, type HeroKind, type MatchEvent } from "@nelcota/game";

import { AILMENT_NAMES } from "../hud/ailment/ailment-plate";
import { createFloatingTexts, type ScreenPoint } from "../hud/floating-texts";
import { HERO_LOOKS } from "../hud/heroes/hero-looks";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";

const HEAD_METERS = 2;
const STRONG_DAMAGE = 28;

const DEFLECTED = "Defendeu!";
const PERFECT = "Perfeito!";

type Teller = GroundPoint & { readonly hero: HeroKind };

/** The page tells only what is about its own person, who may not want the numbers. */
function isTold(event: MatchEvent, me: string, hasNumbers: boolean): boolean {
  const isNumber = ["hit", "hurt", "poisoned", "healed", "drank"].includes(event.kind);

  // Everybody of the match receives the coins, whoever gave the last blow.
  if (event.kind === "defeated") {
    return true;
  }

  return "who" in event && event.who === me && (hasNumbers || !isNumber);
}

/** Writes over the world what the person of this page did: the damage, the wounds, the cures, the guards and the coins. */
export function createFightTexts(
  layer: HTMLElement,
  camera: GameCamera,
  me: string,
): (events: readonly MatchEvent[], player: Teller, hasNumbers: boolean) => void {
  const texts = createFloatingTexts(layer);

  function overHead({ x, z }: GroundPoint): ScreenPoint {
    return placeOnScreen(camera, { x, y: floorHeightAt({ x, z }) + HEAD_METERS, z });
  }

  /** Away from the damage of the same blow, which rises from the head. */
  function tellAilment(event: MatchEvent): void {
    if (event.kind !== "afflicted") {
      return;
    }

    const { x, z } = event;

    texts.add(`${AILMENT_NAMES[event.ailment]}!`, "ailment", () =>
      placeOnScreen(camera, { x, y: floorHeightAt(event), z }),
    );
  }

  function tellHealth(event: MatchEvent, here: GroundPoint): void {
    if (event.kind === "hurt" || event.kind === "poisoned") {
      texts.add(`−${Math.round(event.damage)}`, "wound", () => overHead(event));
    }

    if (event.kind === "healed" || event.kind === "drank") {
      texts.add(`+${Math.ceil(event.health)}`, "cure", () => overHead(here));
    }
  }

  return (events, player, hasNumbers) => {
    const here = { x: player.x, z: player.z };

    for (const event of events.filter((one) => isTold(one, me, hasNumbers))) {
      if (event.kind === "hit") {
        const look = event.damage >= STRONG_DAMAGE ? "strong-damage" : "damage";

        texts.add(String(Math.round(event.damage)), look, () => overHead(event));
      }

      if (event.kind === "defeated") {
        texts.add(`+${event.coins}`, "coin", () => overHead(event));
      }

      tellHealth(event, here);
      tellAilment(event);

      if (event.kind === "deflected") {
        texts.add(event.isPerfect ? PERFECT : DEFLECTED, "praise", () => overHead(here));
      }

      if (event.kind === "powerFull") {
        texts.add(`${HERO_LOOKS[player.hero].moves.skySword.name} pronta!`, "praise", () =>
          overHead(here),
        );
      }
    }

    texts.show();
  };
}
