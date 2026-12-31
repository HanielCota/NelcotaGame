import type { GroundPoint } from "@nelcota/game";
import { Group, type Object3D } from "three";

import { restWhileHidden } from "../../drawing/rest-while-hidden";

/** The way of a blow. Both ends are the same when it only falls on a place. */
export interface Way {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
}

/** Something that a blow leaves for a while. */
export interface Lasting {
  readonly object: Object3D;
  readonly seconds: number;
  readonly lay: (way: Way) => void;
  readonly show: (age: number) => void;
}

/** A few drawings of the same kind, used in turns. The oldest one gives its place to the new. */
export class Echoes {
  readonly object = new Group();
  private readonly drawings: { readonly lasting: Lasting; age: number }[];
  private next = 0;

  constructor(create: () => Lasting, count: number) {
    this.drawings = Array.from({ length: count }, () => ({ lasting: create(), age: Infinity }));
    this.object.add(...this.drawings.map(({ lasting }) => restWhileHidden(lasting.object)));
  }

  start(way: Way): void {
    const drawing = this.drawings[this.next];

    this.next = (this.next + 1) % this.drawings.length;

    if (drawing !== undefined) {
      drawing.age = 0;
      drawing.lasting.lay(way);
    }
  }

  show(seconds: number): void {
    for (const drawing of this.drawings) {
      const { lasting } = drawing;

      drawing.age += seconds;
      lasting.object.visible = drawing.age < lasting.seconds;

      if (lasting.object.visible) {
        lasting.show(drawing.age);
      }
    }
  }
}
