import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { generate } from "@gpu-tex-enc/basis";
import sharp from "sharp";

const folder = join(import.meta.dir, "assets/models/characters/outfits");
const scratch = await mkdtemp(join(tmpdir(), "nelcota-outfits-"));

/** Keep the original WebP for devices without GPU compression. Basis writes the full mip chain. */
async function prepare(name: string): Promise<void> {
  const input = join(scratch, name + ".png");

  await sharp(join(folder, name))
    .resize({ width: 1536, withoutEnlargement: true })
    .png()
    .toFile(input);

  const encoded = generate(input, "ETC1S", true, [
    "-q",
    "215",
    "-comp_level",
    "1",
    "-mipmap",
    "-max_threads",
    "4",
  ]);

  await Bun.write(join(folder, "gpu", name.replace(/\.webp$/, ".ktx2")), Bun.file(encoded));
}

try {
  for (const name of new Bun.Glob("*.webp").scanSync(folder)) {
    // eslint-disable-next-line no-await-in-loop -- the encoder already uses four threads
    await prepare(name);
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
