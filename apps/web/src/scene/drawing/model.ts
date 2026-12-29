import { BufferGeometry, type Group, Mesh, MeshStandardMaterial, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** One painted shape made outside the game. */
export interface PaintedModel {
  geometry: BufferGeometry;
  map: Texture | null;
  /** The whole file, for the ones that also mark places in it. */
  root: Group;
}

function isGeometry(part: unknown): part is BufferGeometry {
  return part instanceof BufferGeometry;
}

/** Loads a file that holds a single painted mesh. */
export async function loadModel(url: string): Promise<PaintedModel> {
  const { scene: root } = await new GLTFLoader().loadAsync(url);
  const painted: PaintedModel[] = [];

  root.updateMatrixWorld(true);
  root.traverse((part) => {
    if (!(part instanceof Mesh)) {
      return;
    }

    const geometry: unknown = part.geometry;
    const material: unknown = part.material;

    if (isGeometry(geometry) && material instanceof MeshStandardMaterial) {
      painted.push({ geometry, map: material.map, root });
    }
  });

  const [model] = painted;

  if (model === undefined) {
    throw new Error(`The model ${url} has no painted shape.`);
  }

  return model;
}
