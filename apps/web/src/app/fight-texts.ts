import { floorHeightAt, type GroundPoint, type HeroKind, type MatchEvent } from "@nelcota/game";

import { AILMENT_NAMES } from "../hud/ailment/ailment-plate";
import { createFloatingTexts, type ScreenPoint } from "../hud/floating-texts";
import { HERO_LOOKS } from "../hud/heroes/hero-looks";
import { BLOOD_FLIGHT_SECONDS } from "../scene/bats/blood-threads";
import type { GameCamera } from "../scene/view/camera";
import { placeOnScreen } from "../scene/view/place-on-screen";

const HEAD_METERS = 2;
const STRONG_DAMAGE = 28;

const DEFLECTED = "Defendeu!";
const PERFECT = "Perfeito!";

type Teller = GroundPoint & { readonly hero: HeroKind };

const NUMBERS: ReadonlySet<MatchEvent["kind"]> = new Set([
  "hit",
  "hurt",
  "drained",
  "healed",
  "drank",
  "fed",
  "covered",
  "absorbed",
]);

/**
 * The page tells only what is about its own person, who may not want the numbers. Who cares for the
 * others also sees what the others received.
 */
function isTold(
  event: MatchEvent,
  { me, hero, hasNumbers }: { me: string; hero: HeroKind; hasNumbers: boolean },
): boolean {
  const isNumber = NUMBERS.has(event.kind);
  const isCare = event.kind === "healed" || event.kind === "covered";

  // Everybody of the match receives the coins, whoever gave the last blow. Some give none.
  if (event.kind === "defeated") {
    return event.coins > 0;
  }

  if (hero === "bonfireMage" && isCare) {
    return hasNumbers;
  }

  return "who" in event && event.who === me && (hasNumbers || !isNumber);
}

interface Told {
  readonly events: readonly MatchEvent[];
  readonly player: Teller;
  readonly hasNumbers: boolean;
}

interface Drinks {
  await: (event: MatchEvent) => void;
  /** The health of the blood that arrived in this picture. */
  arrive: (seconds: number) => number[];
}

/** The number of a drink waits for its blood, and a small one is never told as nothing. */
function createDrinks(): Drinks {
  let coming: { health: number; leftSeconds: number }[] = [];

  return {
    await(event) {
      if (event.kind === "fed" && event.health > 0) {
        const leftSeconds = event.sources.length === 0 ? 0 : BLOOD_FLIGHT_SECONDS;

        coming.push({ health: Math.max(Math.round(event.health), 1), leftSeconds });
      }
    },
    arrive(seconds) {
      const later = coming.map(({ health, leftSeconds }) => ({
        health,
        leftSeconds: leftSeconds - seconds,
      }));

      coming = later.filter(({ leftSeconds }) => leftSeconds > 0);

      return later.filter(({ leftSeconds }) => leftSeconds <= 0).map(({ health }) => health);
    },
  };
}

/** What is written below somebody when a blow left something on them, or null. */
function woundWords(event: MatchEvent): string | null {
  if (event.kind === "sapped") {
    return `−${event.health} de vida máxima`;
  }

  return event.kind === "afflicted" ? `${AILMENT_NAMES[event.ailment]}!` : null;
}

/** Writes over the world what the person of this page did: the damage, the wounds, the cures, the guards and the coins. */
export function createFightTexts(
  layer: HTMLElement,
  camera: GameCamera,
  me: string,
): (told: Told, seconds: number) => void {
  const texts = createFloatingTexts(layer);
  const drinks = createDrinks();

  function overHead({ x, z }: GroundPoint): ScreenPoint {
    return placeOnScreen(camera, { x, y: floorHeightAt({ x, z }) + HEAD_METERS, z });
  }

  /** Away from the damage of the same blow, which rises from the head. */
  function tellAilment(event: MatchEvent): void {
    const words = woundWords(event);

    if (words === null || !("x" in event)) {
      return;
    }

    const { x, z } = event;

    texts.add(words, "ailment", () => placeOnScreen(camera, { x, y: floorHeightAt({ x, z }), z }));
  }

  function tellHealth(event: MatchEvent, here: GroundPoint): void {
    if (event.kind === "hurt" || event.kind === "drained") {
      texts.add(`−${Math.round(event.damage)}`, "wound", () => overHead(event));
    }

    if (event.kind === "healed" || event.kind === "drank" || event.kind === "covered") {
      const place = event.who === me ? here : event;
      const look = event.kind === "covered" ? "shelter" : "cure";

      texts.add(`+${Math.ceil(event.health)}`, look, () => overHead(place));
    }

    if (event.kind === "absorbed") {
      texts.add(`−${Math.ceil(event.health)}`, "shelter", () => overHead(here));
    }
  }

  return ({ events, player, hasNumbers }, seconds) => {
    const here = { x: player.x, z: player.z };

    for (const health of drinks.arrive(seconds)) {
      texts.add(`+${health}`, "cure", () => overHead(here));
    }

    const reader = { me, hero: player.hero, hasNumbers };

    for (const event of events.filter((one) => isTold(one, reader))) {
      if (event.kind === "hit") {
        const look = event.damage >= STRONG_DAMAGE ? "strong-damage" : "damage";

        texts.add(String(Math.round(event.damage)), look, () => overHead(event));
      }

      if (event.kind === "defeated") {
        texts.add(`+${event.coins}`, "coin", () => overHead(event));
      }

      tellHealth(event, here);
      drinks.await(event);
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
