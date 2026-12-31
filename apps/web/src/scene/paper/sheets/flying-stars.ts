import { type ArrowKind, floorHeightAt } from "@nelcota/game";
import { Group, PlaneGeometry } from "three";
import { mix, smoothstep, uv } from "three/tsl";

import { Copies } from "../../drawing/copies";
import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { type DrawnArrow, FLIGHT_HEIGHT, tailShareOf } from "../../ice/ice-arrow";
import { createPaperPaint, PAPER } from "../paper-look";
import { createStarShape } from "../paper-shapes";

type StarKind = Extract<ArrowKind, "paperStar">;

export const STAR_LOOKS: Readonly<Record<StarKind, { tail: { meters: number } }>> = {
  paperStar: { tail: { meters: 2.2 } },
};

/** Of four people who throw at the same time. */
const MOST = 48;
const SIZE = 0.36;
const TAIL_WIDTH = 0.34;
const SPIN = 26; // radians for each second

/** The stars of who flies leave from up there, and are at the height of the enemies after this. */
const COMES_DOWN_SECONDS = 0.22;

function isStar({ kind }: DrawnArrow): boolean {
  return Object.hasOwn(STAR_LOOKS, kind);
}

export interface FlyingStars {
  readonly object: Group;
  /** `liftOf` says how far over the ground the body of somebody is. */
  readonly show: (arrows: readonly DrawnArrow[], liftOf: (owner: string) => number) => void;
}

/** The stars of the common attack, which turn as they fly and leave a line of white air. */
export function createFlyingStars(): FlyingStars {
  const place = uv(); // y goes from 0, at the star, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const inside = place.y
    .oneMinus()
    .mul(smoothstep(0, 0.1, place.y))
    .sub(aside);
  const stars = new Copies(createStarShape().rotateX(-Math.PI / 2), createPaperPaint(), MOST);
  const tails = new Copies(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
    createGlowPaint({
      colorNode: mix(paint(PAPER.fold), paint(PAPER.white), past(inside, 0.2)),
      opacityNode: past(inside, 0).mul(0.75),
    }),
    MOST,
  );

  tails.object.renderOrder = DRAW_ORDER.effect;

  return {
    object: new Group().add(stars.object, tails.object),
    show(arrows, liftOf) {
      const all = arrows.filter(isStar);
      const heightOf = ({ x, z, owner, seconds }: DrawnArrow): number =>
        floorHeightAt({ x, z }) +
        FLIGHT_HEIGHT +
        liftOf(owner) * Math.max(1 - seconds / COMES_DOWN_SECONDS, 0);

      stars.show(
        all.filter(({ stoppedSeconds }) => stoppedSeconds === null),
        (each, star) => {
          each.position.set(star.x, heightOf(star), star.z);
          each.rotation.set(0, star.heading + star.seconds * SPIN, 0);
          each.scale.setScalar(SIZE);
        },
      );
      tails.show(all, (each, star) => {
        const { meters } = STAR_LOOKS.paperStar.tail;

        each.position.set(star.x, heightOf(star), star.z);
        each.rotation.set(0, star.heading, 0);
        each.scale.set(TAIL_WIDTH, 1, meters * tailShareOf(star, meters));
      });
    },
  };
}
