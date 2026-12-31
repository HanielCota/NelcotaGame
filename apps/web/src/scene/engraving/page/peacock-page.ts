import { floorHeightAt, PEACOCK_PAGE, type PeacockPage, smoothstep as stepOf } from "@nelcota/game";
import { CircleGeometry, Group, Mesh, type Texture } from "three";
import { atan, float, fract, mix, positionGeometry, step, texture, uniform, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial, Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createGroundDisc, discSpot } from "../../eclipse/ground-disc";
import { ENGRAVING } from "../paper";
import { createPeacockMaker } from "./peacock";

/** The ground under the tail of the peacock, at the moment of the picture. */
export type ShownPage = PeacockPage & { readonly seconds: number };

const FEATHERS = 14;
const TEETH = 56;

/** In shares of the reach: from where to where each feather is printed. */
const PRINT = { from: 0.17, to: 0.83 } as const;

const OPENS_SECONDS = 0.45;

/** The two halves start to rise a little before they hit who is between them. */
const RISES_SECONDS = 0.38;
const VANISHES_SECONDS = 0.22;

/** The light still gets to the ground, so people see what is under them. */
const OPACITY = 0.9;

interface PageLife {
  /** From 0 to 1, how much of the page is out. */
  readonly opened: UniformNode<"float", number>;
  readonly age: UniformNode<"float", number>;
}

/** A page of a cordel: the feathers around a sun, inside a border of teeth. */
function paintPage(
  spot: Node<"vec2">,
  feather: Texture,
  { opened, age }: PageLife,
): MeshBasicNodeMaterial {
  const far = spot.length();
  const around = atan(spot.y, spot.x)
    .div(Math.PI * 2)
    .add(0.5);
  const across = fract(around.mul(FEATHERS));
  const along = far.sub(PRINT.from).div(PRINT.to - PRINT.from);
  // Read without smaller copies: they would leave a line where one feather ends and the next starts.
  const print = texture(feather, vec2(across, along.clamp(0, 1))).level(float(1));
  const isPrinted = print.a.mul(step(0, along)).mul(step(along, 1));
  const tooth = fract(around.mul(TEETH)).sub(0.5).abs().mul(2);
  const teeth = past(far.sub(0.86).div(0.07), 0).mul(past(tooth.sub(far.sub(0.86).div(0.07)), 0));
  const ray = past(fract(around.mul(16)).sub(0.5).abs().mul(2).sub(far.mul(7).sub(0.35)), 0);
  const sun = past(float(0.055).sub(far), 0).max(ray.mul(step(0.07, far)).mul(step(far, 0.16)));
  const ink = sun.max(ring(far, float(0.845), float(0.008))).max(teeth);
  const page = mix(mix(paint(ENGRAVING.paper), print.rgb, isPrinted), paint(ENGRAVING.ink), ink);
  const beat = age.mul(4).sin().mul(0.5).add(0.5);
  const border = ring(far, float(0.97), float(0.03));

  return createGlowPaint({
    colorNode: mix(
      page,
      mix(paint(ENGRAVING.turquoise), paint(ENGRAVING.paper), beat.mul(0.35)),
      border,
    ),
    opacityNode: past(opened.sub(far), 0).mul(OPACITY),
  });
}

/** One half of the page, which gets up around the line in the middle. */
function createHalf(paper: MeshBasicNodeMaterial): Mesh {
  const half = new Mesh(new CircleGeometry(PEACOCK_PAGE.reach, 40, 0, Math.PI), paper);

  half.renderOrder = DRAW_ORDER.effect;

  return half;
}

export interface PageView {
  object: Group;
  show: (page: ShownPage) => void;
}

/** Makes the pages of the peacock, from the tail that opens to the book that closes. */
export function createPeacockPageMaker(body: Texture, feather: Texture): () => PageView {
  const createPeacock = createPeacockMaker(body, feather);

  return () => {
    const { reach, closesAt, staysFor } = PEACOCK_PAGE;
    const life: PageLife = { opened: uniform(0), age: uniform(0) };
    const page = createGroundDisc(paintPage(discSpot, feather, life), reach);
    const peacock = createPeacock();
    const spot = positionGeometry.xy.div(reach);
    const halves = [
      createHalf(paintPage(spot, feather, life)),
      createHalf(paintPage(spot.negate(), feather, life)),
    ] as const;
    const book = new Group().add(new Group().add(halves[0]), new Group().add(halves[1]));
    const [, other] = book.children;

    page.object.renderOrder = DRAW_ORDER.print;

    if (other !== undefined) {
      other.rotation.y = Math.PI;
    }

    return {
      object: new Group().add(page.object, peacock.object, book),
      show({ x, z, seconds }) {
        const risen = stepOf(seconds, closesAt - RISES_SECONDS, closesAt);
        const gone = stepOf(seconds, closesAt + staysFor - VANISHES_SECONDS, closesAt + staysFor);

        life.opened.value = stepOf(seconds, 0, OPENS_SECONDS) * 1.02;
        life.age.value = seconds;
        page.object.visible = risen === 0;
        book.visible = risen > 0;
        page.lay({ x, z });
        peacock.show({ x, z }, seconds);
        book.position.set(x, floorHeightAt({ x, z }) + 0.12, z);
        book.scale.y = Math.max(1 - gone, 0.001);

        for (const half of halves) {
          half.rotation.x = (risen * risen - 1) * (Math.PI / 2);
        }
      },
    };
  };
}
