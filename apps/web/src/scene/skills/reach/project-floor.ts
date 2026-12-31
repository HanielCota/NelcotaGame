import {
  BRIDGE,
  BRIDGE_ARCH,
  BRIDGE_RAMP_METERS,
  type Deck,
  DECK_EDGE_METERS,
  type GroundPoint,
  landAt,
  LANDS,
} from "@nelcota/game";
import { Vector2 } from "three";
import { float, mix, smoothstep, texture, textureLoad, uniform, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";

import { heightField, POINTS_PER_METER } from "../../terrain/height-field";

/** Over the grass and the slabs, in meters. */
const CLOTH_HEIGHT = 0.16;

/** Catmull-Rom interpolation through four adjacent samples on a bank. */
function weights(t: Node<"float">): Node<"vec4"> {
  const square = t.mul(t);
  const cube = square.mul(t);

  return vec4(
    square.mul(2).sub(t).sub(cube),
    cube.mul(3).sub(square.mul(5)).add(2),
    t.add(square.mul(4)).sub(cube.mul(3)),
    cube.sub(square),
  ).mul(0.5);
}

function createBank(place: Node<"vec2">) {
  let field = heightField();
  const map = texture(field.map);
  const corner = uniform(new Vector2(field.left, field.top));
  const limit = uniform(new Vector2(field.width - 3, field.height - 3));

  map.mergeable = false;

  const pixel = place.mul(POINTS_PER_METER).sub(corner).max(vec2(1)).min(limit);
  const cell = pixel.floor();
  const share = pixel.sub(cell);
  const across = weights(share.x);
  const row = (z: number): Node<"float"> => {
    const sample = (x: number): Node<"float"> => textureLoad(map, cell.add(vec2(x, z)).toIVec2()).r;

    return vec4(sample(-1), sample(0), sample(1), sample(2)).dot(across);
  };

  return {
    height: vec4(row(-1), row(0), row(1), row(2)).dot(weights(share.y)).min(0),
    follow: (origin: GroundPoint) => {
      const next = heightField(landAt(origin).name);

      if (next === field) {
        return;
      }

      field = next;
      map.value = field.map;
      corner.value.set(field.left, field.top);
      limit.value.set(field.width - 3, field.height - 3);
    },
  };
}

/** Keep sharp edges out of the height texture. The planks end exactly where walking does. */
function deckAt(point: Node<"vec2">, deck: Deck): Node<"float"> {
  const { from, to, halfWidth, height } = deck;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  const local = point.sub(vec2(from.x, from.z));
  const along = local.dot(vec2(dx / length, dz / length));
  const across = local.dot(vec2(-dz / length, dx / length));
  const onDeck = along
    .greaterThan(DECK_EDGE_METERS)
    .and(along.lessThan(length - DECK_EDGE_METERS))
    .and(across.abs().lessThan(halfWidth - DECK_EDGE_METERS));

  return onDeck.select(float(height), float(-1));
}

function bridgeAt(point: Node<"vec2">): Node<"float"> {
  const { halfLength, halfWidth, endMeters, middleMeters } = BRIDGE_ARCH;
  const local = point.sub(vec2(BRIDGE.x, BRIDGE.z));
  const sin = Math.sin(BRIDGE.turn);
  const cos = Math.cos(BRIDGE.turn);
  const along = local.dot(vec2(cos, -sin)).abs();
  const across = local.dot(vec2(sin, cos)).abs();
  const past = along.sub(halfLength);
  const share = along.div(halfLength).min(1);
  const arch = mix(middleMeters, endMeters, share.mul(share));
  const climb = smoothstep(-BRIDGE_RAMP_METERS / 2, BRIDGE_RAMP_METERS, past).oneMinus();
  const onBridge = across.lessThanEqual(halfWidth).and(past.lessThanEqual(BRIDGE_RAMP_METERS));

  return onBridge.select(arch.mul(climb).add(BRIDGE.y), float(-1));
}

/** The same surfaces as floorHeightAt, evaluated only at the vertices of the indicator. */
export function projectFloor(point: Node<"vec2">) {
  const bank = createBank(point);
  let height = bank.height.max(bridgeAt(point));

  for (const land of Object.values(LANDS)) {
    for (const deck of land.decks) {
      height = height.max(deckAt(point, deck));
    }
  }

  return { positionNode: vec3(point.x, height.add(CLOTH_HEIGHT), point.y), follow: bank.follow };
}
