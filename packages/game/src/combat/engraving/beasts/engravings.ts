import { type GroundPoint, headingTo } from "../../../geometry/shapes";
import type { Player } from "../../../players/player";
import { isNow } from "../../action";
import type { Field } from "../../called/field";
import type { Foe } from "../../foe";
import { JAGUAR_CALL, PEACOCK_CALL } from "../engraving-skills";
import type { Beast } from "./beast";
import { addDrawing, type DrawnBeast, stepDrawing, type WaitingDrawing } from "./drawing";
import { landJaguar, stepJaguar } from "./jaguar";
import { landOx, stepOx } from "./ox";
import { keepsDrawing, landPage, type PeacockPage, stepPage } from "./peacock-page";

/** Who somebody on an ox already trampled, and where they were in the step before. */
interface Ride extends GroundPoint {
  readonly heading: number;
  readonly struck: readonly string[];
}

/** An ox that runs alone also has to remember who it hit. */
interface RunningBeast extends Beast {
  readonly struck: readonly string[];
}

type Mark = Pick<Beast, "owner" | "beast" | "x" | "z" | "heading">;

/** Everything that the engraver put in the world: the beasts, their drawings and the pages. */
export class Engravings {
  beasts: readonly RunningBeast[] = [];
  drawings: readonly WaitingDrawing[] = [];
  pages: readonly PeacockPage[] = [];
  private readonly rides = new Map<string, Ride>();
  private readonly createId: () => string;

  constructor(createId: () => string) {
    this.createId = createId;
  }

  /** What leaves the gouge of somebody in this step of their action. */
  call(owner: string, player: Player): void {
    const { action, x, z, heading } = player;

    if (action.kind === "jaguarCall" && isNow(action, JAGUAR_CALL.callsAt)) {
      const { foe, target } = action;

      this.release("jaguar", { owner, x, z, heading, foe, target, isRisen: false });
    }

    if (action.kind === "peacockCall" && isNow(action, PEACOCK_CALL.callsAt)) {
      const { target } = action;

      this.pages = [
        ...this.pages,
        { id: this.createId(), owner, x: target.x, z: target.z, steps: 0 },
      ];
    }

    if (action.kind === "oxRide" && !this.rides.has(owner)) {
      this.rides.set(owner, { x, z, heading, struck: [] });
    }
  }

  step(field: Field): void {
    this.moveRides(field);
    this.moveBeasts(field);
    this.pages = this.pages.map(stepPage).filter((page) => page !== null);
    this.wakeDrawings(field);
    this.landPages(field);
  }

  private release(
    beast: DrawnBeast,
    { x, z, target, ...more }: Omit<Beast, "id" | "steps" | "beast">,
  ): void {
    const id = this.createId();

    this.beasts = [
      ...this.beasts,
      { ...more, id, beast, x, z, target: { x: target.x, z: target.z }, steps: 0, struck: [] },
    ];
  }

  private draw({ owner, beast, x, z, heading }: Mark): void {
    const drawing = { id: this.createId(), owner, beast, x, z, heading, steps: 0 };

    this.drawings = addDrawing(this.drawings, drawing);
  }

  /** The ox tramples from where it was to where it is, and stays on the ground when he jumps off. */
  private moveRides(field: Field): void {
    for (const [owner, ride] of this.rides) {
      const rider = field.findOwner(owner);

      if (rider?.action.kind !== "oxRide") {
        this.rides.delete(owner);
        this.draw({ owner, beast: "ox", x: ride.x, z: ride.z, heading: ride.heading });
        continue;
      }

      const { x, z, heading } = rider;
      const [from, to] = [
        { x: ride.x, z: ride.z },
        { x, z },
      ];
      const strike = landOx({ from, to, struck: ride.struck, isRisen: false }, field.readFoes());
      const struck = strike?.hits.map(({ foe }) => foe.id) ?? [];

      this.rides.set(owner, { x, z, heading, struck: [...ride.struck, ...struck] });

      if (strike !== null) {
        field.land(owner, strike);
      }
    }
  }

  private moveBeasts(field: Field): void {
    const running: RunningBeast[] = [];

    for (const before of this.beasts) {
      const foes = field.readFoes();
      const after = before.beast === "jaguar" ? stepJaguar(before, foes) : stepOx(before);

      if (after === null) {
        this.leave(before);
        continue;
      }

      running.push({ ...after, struck: this.strike(before, after, field) });
    }

    this.beasts = running;
  }

  /** Lands the blow of this step, and tells who was already hit. */
  private strike(before: RunningBeast, after: Beast, field: Field): readonly string[] {
    const foes: readonly Foe[] = field.readFoes();
    const { struck, isRisen } = before;
    const strike =
      after.beast === "jaguar"
        ? landJaguar(after, foes)
        : landOx(
            {
              from: { x: before.x, z: before.z },
              to: { x: after.x, z: after.z },
              struck,
              isRisen,
            },
            foes,
          );

    if (strike === null) {
      return struck;
    }

    field.land(before.owner, strike);

    return [...struck, ...strike.hits.map(({ foe }) => foe.id)];
  }

  /** Each beast rises only once. */
  private leave(beast: Beast): void {
    if (!beast.isRisen) {
      this.draw(beast);
    }
  }

  private wakeDrawings(field: Field): void {
    if (this.drawings.length === 0) {
      return;
    }

    const [people, foes] = [field.readPeople(), field.readFoes()];
    const left: WaitingDrawing[] = [];

    for (const before of this.drawings) {
      const isKept = keepsDrawing(this.pages, before);
      const { drawing, quarry } = stepDrawing(before, { people, foes, isKept });

      if (drawing !== null) {
        left.push(drawing);
      }

      if (quarry !== null) {
        const { owner, beast, x, z } = before;
        const heading = headingTo(before, quarry);

        this.release(beast, {
          owner,
          x,
          z,
          heading,
          foe: quarry.id,
          target: quarry,
          isRisen: true,
        });
      }
    }

    this.drawings = left;
  }

  private landPages(field: Field): void {
    for (const page of this.pages) {
      const strike = landPage(page, field.readFoes());

      if (strike !== null) {
        field.land(page.owner, strike);
      }
    }
  }
}
