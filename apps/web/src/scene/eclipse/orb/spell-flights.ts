import { type ArrowKind, CONSTELLATION, floorHeightAt } from "@nelcota/game";
import { type Group, type Object3D, Vector3 } from "three";

import { createSparkShotMaker, isSpark } from "../../bonfire/spark-shot";
import { Pool } from "../../drawing/pool";
import { createArcaneBoltMaker, isBolt } from "../../gravity/arcane-bolt";
import { type DrawnArrow, FLIGHT_HEIGHT } from "../../ice/ice-arrow";
import { createFlameShot, isFlame } from "../abyss/flame-shot";
import { createDartShotMaker, isDart } from "../dart/dart-shot";
import { type OrbBirth, OrbBirths } from "./orb-births";

/** A shot of a scepter, a staff or a wand at the moment of the picture. */
export interface ShownSpell<Kind extends ArrowKind> {
  readonly arrow: DrawnArrow & { readonly kind: Kind };
  readonly birth: OrbBirth;
  /** Where the match has it. */
  readonly place: Vector3;
}

export interface SpellDrawing<Kind extends ArrowKind> {
  object: Object3D;
  show: (spell: ShownSpell<Kind>) => void;
}

/** The darts, the fires and the spells in the air, which leave the weapon of who threw them. */
export function createSpellFlights(
  parent: Group,
  orbOf: (owner: string) => Object3D | null,
): (arrows: readonly DrawnArrow[]) => void {
  const births = new OrbBirths(orbOf);
  const place = new Vector3();
  const darts = new Pool(parent, createDartShotMaker());
  const flames = new Pool(parent, createFlameShot, CONSTELLATION.crystals);
  const sparks = new Pool(parent, createSparkShotMaker());
  const bolts = new Pool(parent, createArcaneBoltMaker());

  function spellOf<Kind extends ArrowKind>(
    arrow: DrawnArrow & { readonly kind: Kind },
  ): ShownSpell<Kind> {
    const { x, z } = arrow;

    place.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);

    return { arrow, birth: births.of(arrow, place), place };
  }

  return (arrows) => {
    births.keep(arrows);
    darts.show(arrows.filter(isDart), (drawing, dart) => {
      drawing.show(spellOf(dart));
    });
    flames.show(arrows.filter(isFlame), (drawing, flame) => {
      drawing.show(spellOf(flame));
    });
    sparks.show(arrows.filter(isSpark), (drawing, spark) => {
      drawing.show(spellOf(spark));
    });
    bolts.show(arrows.filter(isBolt), (drawing, bolt) => {
      drawing.show(spellOf(bolt));
    });
  };
}
