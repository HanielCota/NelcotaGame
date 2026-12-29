import { type BufferGeometry, InstancedMesh, type Material, Sphere, type Vector3 } from "three";

/** Things so small and so moving that the material alone decides where each one is. */
export interface SwarmPlan {
  geometry: BufferGeometry;
  material: Material;
  count: number;
  /** The ball where all of them stay, so the camera skips the ones it does not see. */
  middle: Vector3;
  radius: number;
}

export function createSwarm({
  geometry,
  material,
  count,
  middle,
  radius,
}: SwarmPlan): InstancedMesh {
  const swarm = new InstancedMesh(geometry, material, count);

  swarm.boundingSphere = new Sphere(middle, radius);

  return swarm;
}
