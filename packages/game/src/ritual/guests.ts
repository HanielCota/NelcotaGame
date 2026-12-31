import { type Enemy, hangEnemy, type PartySize } from "../enemies/enemy";
import type { EnemyKind } from "../enemies/traits";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import { nextPhase, type Phase } from "../phase";

/** From this phase on, cashews attack who calls the last boss. */
const FIRST_PHASE = 2;

const GUEST = "guest-";
const RING_METERS = 7.6;
const FALL_METERS = 9;

/** One place for each, around the altar. They come in this order, which mixes near and far. */
const KINDS = [
  "cashew",
  "greenNut",
  "cashew",
  "cashew",
  "greenNut",
  "cashew",
  "greenNut",
  "cashew",
] as const satisfies readonly EnemyKind[];

/** How many fight at the same time, by how many people there are. Alone, only two. */
const MOST_GUESTS: Record<PartySize, number> = { 1: 2, 2: 4, 3: 6, 4: 8 };

/** The next one comes from the other side. */
const TURNS_APART = 3;

export function isGuest({ id }: Pick<Enemy, "id">): boolean {
  return id.startsWith(GUEST);
}

/** Their places, still empty. They grow in no tree: only the ritual calls them. */
export function hideGuests(phase: Phase): Enemy[] {
  if (phase < FIRST_PHASE || nextPhase(phase) === null) {
    return [];
  }

  const { x, z } = landOf(phase).arena;
  const altar: GroundPoint = { x, z };

  return KINDS.map((kind, index) => {
    const heading = ((index * TURNS_APART + 0.5) / KINDS.length) * Math.PI * 2;
    const home = pointAhead(altar, heading, RING_METERS);
    const guest = hangEnemy({
      id: `${GUEST}${index}`,
      kind,
      phase,
      perch: { ...home, height: FALL_METERS },
      home,
      heading: headingTo(home, altar),
    });

    return { ...guest, action: { kind: "gone", steps: 0 } };
  });
}

/** Falls from the sky at once, whole again. */
function drop(guest: Enemy): Enemy {
  return { ...hangEnemy(guest), action: { kind: "falling", steps: 0, shakeSeconds: 0 } };
}

/** Who comes now, so that there are always as many as the group can take. */
export function callGuests(enemies: readonly Enemy[], party: PartySize): readonly Enemy[] {
  const guests = enemies.filter(isGuest);
  const isAway = ({ action }: Enemy): boolean => action.kind === "gone";
  const fighting = guests.filter((guest) => !isAway(guest));
  const coming = guests
    .filter(isAway)
    .filter(({ home }) => fighting.every((other) => metersBetween(home, other) > other.radius * 2))
    .slice(0, Math.max(MOST_GUESTS[party] - fighting.length, 0));

  return enemies.map((enemy) => (coming.includes(enemy) ? drop(enemy) : enemy));
}
