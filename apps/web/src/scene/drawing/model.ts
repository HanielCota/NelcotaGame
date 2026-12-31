import {
  BufferGeometry,
  type Group,
  Mesh,
  MeshStandardMaterial,
  type Texture,
  type Vector3,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export function createModelLoader(): GLTFLoader {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

/** One painted shape made outside the game. */
export interface PaintedModel {
  geometry: BufferGeometry;
  map: Texture | null;
  /** The whole file, for the ones that also mark places in it. */
  root: Group;
}

/** One of the painted shapes of a file, and where it goes in the whole. */
export interface PaintedPart extends PaintedModel {
  name: string;
  position: Vector3;
}

function isGeometry(part: unknown): part is BufferGeometry {
  return part instanceof BufferGeometry;
}

/** Loads a file whose painted meshes move apart from each other. */
export async function loadParts(url: string): Promise<PaintedPart[]> {
  const { scene: root } = await createModelLoader().loadAsync(url);
  const painted: PaintedPart[] = [];

  root.updateMatrixWorld(true);
  root.traverse((part) => {
    if (!(part instanceof Mesh)) {
      return;
    }

    const geometry: unknown = part.geometry;
    const material: unknown = part.material;

    if (isGeometry(geometry) && material instanceof MeshStandardMaterial) {
      const { name, position } = part;

      painted.push({ geometry, map: material.map, root, name, position });
    }
  });

  return painted;
}

/** Loads a file that holds a single painted mesh. */
export async function loadModel(url: string): Promise<PaintedModel> {
  const [model] = await loadParts(url);

  if (model === undefined) {
    throw new Error(`The model ${url} has no painted shape.`);
  }

  return model;
}
