import { BARK, type BossKind, type MiniBossKind, type Placement, stepsIn } from "@nelcota/game";
import {
  type BufferGeometry,
  Group,
  MathUtils,
  type Matrix4,
  Matrix4 as Place,
  Mesh,
  type Object3D,
  SphereGeometry,
  type Texture,
  Vector3,
} from "three";
import { luminance, mix, texture, uniform, vec3 } from "three/tsl";

import trunkUrl from "../../../assets/models/trees/cashew-trunk.glb";
import { createInstances } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createHalo } from "../drawing/paint/halo";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { createCrownPainter, type CrownPainter } from "../trees/crown";
import { createBark, createHeartPaint } from "./bark/bark";
import { BARK_PARTS } from "./bark/bark-parts";
import { createBlossoms } from "./blossoms";

/** A small one, beside the trees of the orchard. */
const TREE_SCALE = 0.86;
/** The two long branches go to the sides, and never hide the face of the bark. */
const FACE_FREE_TURN = 1.6;

const TIP_NAME = /^tip-\d+$/;
const FILLER_DROP_METERS = 0.3;

/** The crown opens from here, where the branches leave the trunk. */
const CROWN_METERS = 1.5;

/** As soon as its boss falls, the bark has its first crack. */
const FIRST_CRACK = 0.2;

const BURST_SECONDS = 0.55;
const BLOOM_SECONDS = 1.1;
const SHINE_SECONDS = 0.3;
const TREMBLE_METERS = 0.07;
const LOSE_LIGHT_PER_SECOND = 2.5;
const OPEN_PER_SECOND = 14;

export interface ShownTree {
  readonly boss: MiniBossKind;
  /** The steps of blows that its bark still stands. */
  readonly bark: number;
  readonly isHeld: boolean;
}

export interface TreeDrawing {
  readonly object: Group;
  show: (tree: ShownTree, seconds: number) => void;
  /** Answers a blow on the bark. */
  hit: () => void;
  showHalo: (isShown: boolean) => void;
}

export type CreateTree = (boss: MiniBossKind, place: Placement) => TreeDrawing;

export function isMiniBoss(boss: BossKind): boss is MiniBossKind {
  return Object.hasOwn(BARK_PARTS, boss);
}

/** Goes a little past the end and comes back, as something alive that opens. */
function springOut(share: number): number {
  const left = 1 - share;

  return 1 - left ** 3 * Math.cos(share * Math.PI * 2.2);
}

interface TrunkParts {
  readonly geometry: BufferGeometry;
  readonly map: Texture | null;
  readonly tips: readonly Matrix4[];
  readonly paintCrown: CrownPainter;
}

/** Gray and dry inside the bark, and brown again when it is free. */
function createTrunk({ geometry, map }: TrunkParts): {
  parts: Object3D[];
  life: { value: number };
} {
  const life = uniform(0);
  const color = map === null ? vec3(0.5) : texture(map).rgb;
  const dry = vec3(luminance(color)).mul(vec3(1.02, 0.94, 0.88));
  const material = createToonPaint({ colorNode: mix(dry, color, life) });
  const place = [new Place()];

  return {
    parts: [createOutlines(geometry, place), createInstances({ geometry, material }, place)],
    life,
  };
}

/** The leaves, the fruits and the flowers, which all open together. */
function createCrown({ tips, paintCrown }: TrunkParts): Group {
  const middle = new Vector3();

  for (const tip of tips) {
    middle.addScaledVector(new Vector3().setFromMatrixPosition(tip), 1 / tips.length);
  }

  const fillers = tips.map((tip) => {
    const between = new Vector3().setFromMatrixPosition(tip).lerp(middle, 0.6);

    return new Place().setPosition(between.setY(between.y - FILLER_DROP_METERS));
  });
  const crown = new Group();

  crown.add(
    ...paintCrown({
      leaves: [...tips, ...fillers],
      fruitTips: [...tips],
      fruitChance: 0.8,
      size: 1,
    }),
    createBlossoms([...tips, ...fillers]),
  );

  return crown;
}

/** One tree with its bark, which remembers what it already showed. */
class DrawnTree implements TreeDrawing {
  readonly object = new Group();
  readonly showHalo: (isShown: boolean) => void;
  private readonly inside = new Group();
  private readonly crown: Group;
  private readonly trunkLife: { value: number };
  private readonly bark: ReturnType<typeof createBark>;
  private readonly heart = createHeartPaint();
  private readonly core: Mesh;
  /** Null until the first picture, so who arrives late sees the tree as it already is. */
  private bloom: number | null = null;
  private burst = 0;
  private held = 1;
  private open = 0;
  private shine = 0;
  private age = 0;

  constructor(parts: TrunkParts, boss: MiniBossKind, { x, z, y = 0 }: Placement) {
    const trunk = createTrunk(parts);

    this.crown = createCrown(parts);
    this.trunkLife = trunk.life;
    this.bark = createBark(boss);
    this.core = new Mesh(
      new SphereGeometry(0.76, 16, 12).scale(1, 1.12, 1).translate(0, 0.88, 0),
      this.heart.paint,
    );
    this.inside.add(...trunk.parts, this.crown);
    this.inside.scale.setScalar(TREE_SCALE);
    this.inside.rotation.y = FACE_FREE_TURN;
    this.object.add(this.inside, this.core, this.bark.object);
    this.object.position.set(x, y, z);
    this.showHalo = createHalo(this.bark.object);
  }

  hit(): void {
    this.shine = 1;
  }

  show({ bark, isHeld }: ShownTree, seconds: number): void {
    const isFree = bark === 0;
    const left = bark / stepsIn(BARK.seconds);
    const wanted = isHeld ? 0 : FIRST_CRACK + (1 - FIRST_CRACK) * (1 - left);

    if (this.bloom === null || (!isFree && this.bloom > 0)) {
      this.start(isFree, isHeld, wanted);
    }

    this.age += seconds;
    this.shine = Math.max(this.shine - seconds / SHINE_SECONDS, 0);
    this.held = Math.max(this.held - seconds * LOSE_LIGHT_PER_SECOND, Number(isHeld));
    this.open = MathUtils.damp(this.open, wanted, OPEN_PER_SECOND, seconds);

    if (isFree) {
      this.burst = Math.min(this.burst + seconds / BURST_SECONDS, 1);
      this.bloom = Math.min((this.bloom ?? 0) + seconds / BLOOM_SECONDS, 1);
    }

    this.draw(this.bloom ?? 0);
  }

  /** Also when a lost phase puts the bark back. */
  private start(isFree: boolean, isHeld: boolean, open: number): void {
    this.bloom = Number(isFree);
    this.burst = Number(isFree);
    this.held = Number(isHeld);
    this.open = open;
  }

  private draw(bloom: number): void {
    const grown = springOut(bloom);
    const tremble = this.shine * TREMBLE_METERS;

    this.trunkLife.value = bloom;
    this.crown.visible = bloom > 0;
    this.crown.scale.setScalar(Math.max(grown, 0.001));
    this.crown.position.y = CROWN_METERS * (1 - grown);
    this.core.visible = this.burst < 0.4;
    this.core.scale.setScalar(1 - this.burst * 2);
    this.heart.show(this.open * 0.85 + this.shine * 0.15);
    this.bark.object.position.x = Math.sin(this.age * 70) * tremble;
    this.bark.show({
      held: this.held,
      open: this.open,
      burst: this.burst,
      shine: this.shine,
      age: this.age,
    });
  }
}

/** The same small cashew tree in every land. Only its bark changes with the boss. */
export async function loadBoundTrees(): Promise<CreateTree> {
  const { geometry, map, root } = await loadModel(trunkUrl);
  const tips = root.children
    .filter(({ name }) => TIP_NAME.test(name))
    .map(({ matrixWorld }) => matrixWorld.clone());
  const parts: TrunkParts = { geometry, map, tips, paintCrown: createCrownPainter() };

  return (boss, place) => new DrawnTree(parts, boss, place);
}
