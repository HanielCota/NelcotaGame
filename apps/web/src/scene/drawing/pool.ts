import type { Group, Object3D } from "three";

import { restWhileHidden } from "./rest-while-hidden";

/** Something drawn only from the state of the match. */
interface Drawing {
  object: Object3D;
}

/** Keeps one drawing for each thing that exists now, and uses again the ones that are free. */
export class Pool<Kind extends Drawing> {
  private readonly parent: Group;
  private readonly create: () => Kind;
  private readonly drawings: Kind[] = [];

  /** The first ones exist from the start, so their paint is ready before the first use. */
  constructor(parent: Group, create: () => Kind, ready = 1) {
    this.parent = parent;
    this.create = create;

    for (let made = 0; made < ready; made += 1) {
      this.add();
    }
  }

  show<Item>(items: readonly Item[], draw: (drawing: Kind, item: Item) => void): void {
    while (this.drawings.length < items.length) {
      this.add();
    }

    for (const [index, drawing] of this.drawings.entries()) {
      const item = items[index];

      drawing.object.visible = item !== undefined;

      if (item !== undefined) {
        draw(drawing, item);
      }
    }
  }

  private add(): void {
    const drawing = this.create();

    this.drawings.push(drawing);
    this.parent.add(restWhileHidden(drawing.object));
  }
}

/**
 * As a `Pool`, but each name keeps its drawing while it is shown. It is for drawings that remember
 * something from one picture to the next, such as a color that fades.
 */
export class NamedPool<Kind extends Drawing> {
  private readonly parent: Group;
  private readonly create: () => Kind;
  private readonly used = new Map<string, Kind>();
  private readonly free: Kind[] = [];

  /** The first ones exist from the start, so their paint is ready before the first use. */
  constructor(parent: Group, create: () => Kind, ready = 1) {
    this.parent = parent;
    this.create = create;
    this.free.push(...Array.from({ length: ready }, () => this.add()));
  }

  show<Item extends { readonly id: string }>(
    items: readonly Item[],
    draw: (drawing: Kind, item: Item) => void,
  ): void {
    for (const [id, drawing] of this.used) {
      if (!items.some((item) => item.id === id)) {
        this.used.delete(id);
        this.free.push(drawing);
      }
    }

    for (const { object } of this.free) {
      object.visible = false;
    }

    for (const item of items) {
      const drawing = this.used.get(item.id) ?? this.free.pop() ?? this.add();

      this.used.set(item.id, drawing);
      drawing.object.visible = true;
      draw(drawing, item);
    }
  }

  private add(): Kind {
    const drawing = this.create();

    this.parent.add(restWhileHidden(drawing.object));

    return drawing;
  }
}
