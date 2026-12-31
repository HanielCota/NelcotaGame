import { expect, test } from "bun:test";
import { join } from "node:path";

import { NodeIO, type Root } from "@gltf-transform/core";
import { EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

import { packModel } from "./models";

function attributes(root: Root) {
  return root.listMeshes().flatMap((mesh) =>
    mesh.listPrimitives().map((primitive) =>
      primitive
        .listSemantics()
        .sort()
        .map((semantic) => {
          const values = primitive.getAttribute(semantic)?.getArray();
          if (values == null) {
            throw new Error("Missing vertex data");
          }

          return [semantic, Bun.hash(values)];
        }),
    ),
  );
}

test("the production heroine keeps the original skin, clips and vertex attributes", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, EXTTextureWebP])
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const path = join(import.meta.dir, "assets/models/characters/heroine.glb");
  const original = await Bun.file(path).bytes();
  const packed = await packModel(path);
  expect(packed.length).toBeLessThan(original.length);
  const before = (await io.readBinary(original)).getRoot();
  const after = (await io.readBinary(packed)).getRoot();
  const joints = (root: Root) =>
    root.listSkins().map((skin) => skin.listJoints().map((joint) => joint.getName()));
  const clips = (root: Root) => root.listAnimations().map((clip) => clip.getName());
  expect(joints(after)).toEqual(joints(before));
  expect(clips(after)).toEqual(clips(before));
  expect(attributes(after)).toEqual(attributes(before));
  expect(after.listTextures()[0]?.getSize()).toEqual([1536, 1536]);
});
