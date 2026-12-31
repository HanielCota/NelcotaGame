import { type Deck, type Land, metersBetween, terrainAt } from "@nelcota/game";
import { BoxGeometry, CylinderGeometry, Group, MathUtils, Matrix4, Vector3 } from "three";

import { createInstances } from "../drawing/instances";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { createRipples } from "../water/ripples";
import { metersToShore } from "../water/water-level";
import { pointsOfRope, ROPE_PIECE, ropePieces } from "./rope";
import { OLD_WOOD_COLORS, WOOD_PAINT } from "./wood";

const PLANK_METERS = 0.36;
const PLANK_GAP_METERS = 0.045;
const PLANK_THICKNESS = 0.09;
const POST_METERS = 1.5;
const POST_TOP_METERS = 1;
const ROPE_METERS = 0.86;
const POST_RADIUS_METERS = 0.13;
const POSTS_PER_SIDE = 4;

/** Where the planks of a deck go: Z runs along it, and 0 is the middle of its first edge. */
function deckSpace({ from, to }: Deck): { place: Matrix4; length: number } {
  const heading = Math.atan2(to.x - from.x, to.z - from.z);

  return {
    place: new Matrix4().makeRotationY(heading).setPosition(from.x, 0, from.z),
    length: metersBetween(from, to),
  };
}

/** No plank is as long, as straight or as high as the next one. */
function planksOf(deck: Deck, key: number): Matrix4[] {
  const { place, length } = deckSpace(deck);
  const count = Math.round(length / PLANK_METERS);
  const uneven = (index: number, part: number): number =>
    MathUtils.seededRandom(key * 1000 + index * 10 + part) - 0.5;

  return Array.from({ length: count }, (_, index) =>
    place
      .clone()
      .multiply(
        new Matrix4()
          .makeRotationY(uneven(index, 1) * 0.07)
          .setPosition(
            uneven(index, 2) * 0.12,
            deck.height - PLANK_THICKNESS / 2 + uneven(index, 3) * 0.02,
            ((index + 0.5) * length) / count,
          ),
      )
      .scale(new Vector3(deck.halfWidth * 2 + uneven(index, 4) * 0.2, 1, 1)),
  );
}

/** Posts on both sides of the pier. The first ones stay at the shore, before the water. */
function postsOf(deck: Deck): Vector3[][] {
  const { place, length } = deckSpace(deck);

  return [-1, 1].map((side) =>
    Array.from({ length: POSTS_PER_SIDE }, (_, index) =>
      new Vector3(
        side * (deck.halfWidth + 0.1),
        0,
        MathUtils.lerp(length * 0.18, length - 0.2, index / (POSTS_PER_SIDE - 1)),
      ).applyMatrix4(place),
    ),
  );
}

function createPlanks(places: Matrix4[]): Group {
  const planks = new Group();
  const plank = new BoxGeometry(1, PLANK_THICKNESS, PLANK_METERS - PLANK_GAP_METERS);

  planks.add(
    createOutlines(plank, places),
    createInstances(
      { geometry: plank, material: createToonPaint({}), tones: OLD_WOOD_COLORS },
      places,
    ),
  );

  return planks;
}

/** The pier of a land, with its posts and ropes. */
function createPier(pier: Deck): Group {
  const parts = new Group();
  const sides = postsOf(pier);
  const post = new CylinderGeometry(0.1, POST_RADIUS_METERS, POST_METERS, 9).translate(
    0,
    POST_TOP_METERS - POST_METERS / 2,
    0,
  );
  const posts = sides.flat().map((foot) => new Matrix4().setPosition(foot));

  const wetPosts = sides
    .flat()
    .filter(({ x, z }) => metersToShore(terrainAt(x, z)) < 0)
    .map(({ x, z }) => ({ x, z, radius: POST_RADIUS_METERS }));

  const ropes = sides.flatMap((side) =>
    side.slice(1).flatMap((end, index) =>
      ropePieces(
        pointsOfRope({
          from: (side[index] ?? end).clone().setY(ROPE_METERS),
          to: end.clone().setY(ROPE_METERS),
          sagMeters: 0.2,
          pieces: 6,
        }),
      ),
    ),
  );

  parts.add(
    createRipples(wetPosts),
    createOutlines(post, posts),
    createInstances({ geometry: post, material: WOOD_PAINT }, posts),
    createInstances(
      { geometry: ROPE_PIECE, material: createToonPaint({ color: "#d9b679" }) },
      ropes,
    ),
  );

  return parts;
}

/** The planks over the water of a land. Only the first ones are a pier. */
export function createDecks({ decks }: Pick<Land, "decks">): Group {
  const [pier] = decks;
  const wood = createPlanks(decks.flatMap((deck, index) => planksOf(deck, index + 1)));

  if (pier !== undefined) {
    wood.add(createPier(pier));
  }

  return wood;
}
