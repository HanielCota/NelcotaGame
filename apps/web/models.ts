import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

/** Keep positions, bone weights and custom outline attributes at their original precision. */
export async function packModel(path: string): Promise<Uint8Array> {
  await MeshoptEncoder.ready;

  const io = new NodeIO()
    .registerExtensions([EXTTextureWebP, EXTMeshoptCompression])
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const original = await Bun.file(path).bytes();
  const model = await io.readBinary(original);

  await Promise.all(
    model
      .getRoot()
      .listTextures()
      .map(async (texture) => {
        const size = texture.getSize();
        const image = texture.getImage();

        if (
          image === null ||
          size === null ||
          Math.max(...size) <= 1536 ||
          texture.getMimeType() !== "image/webp"
        ) {
          return;
        }

        const smaller = await sharp(image)
          .resize(1536, 1536, { fit: "inside" })
          .webp({ quality: 90 })
          .toBuffer();

        if (smaller.length < image.length) {
          texture.setImage(smaller);
        }
      }),
  );

  model.createExtension(EXTMeshoptCompression).setRequired(true);

  const packed = await io.writeBinary(model);

  return packed.length < original.length ? packed : original;
}
