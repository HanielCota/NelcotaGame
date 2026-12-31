import { LinearMipmapLinearFilter, SRGBColorSpace, type Texture, TextureLoader } from "three";

import engraver from "../../../assets/paper/engraver.webp";
import falcon from "../../../assets/paper/falcon.webp";
import feather from "../../../assets/paper/feather.webp";
import jaguar from "../../../assets/paper/jaguar.webp";
import ox from "../../../assets/paper/ox.webp";
import peacock from "../../../assets/paper/peacock.webp";

/** The colors of everything that comes out of the paper. */
export const ENGRAVING = {
  paper: "#fbf1da",
  ink: "#14181f",
  blue: "#2338a8",
  turquoise: "#17b3ad",
} as const;

const PICTURES = { engraver, falcon, feather, jaguar, ox, peacock } as const;

const SHARPNESS = 4; // the camera looks at what lies on the ground from the side

/** An engraving cut out of its page: what is around it is see-through. */
export async function loadPaper(name: keyof typeof PICTURES): Promise<Texture> {
  const picture = await new TextureLoader().loadAsync(PICTURES[name]);

  picture.colorSpace = SRGBColorSpace;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.anisotropy = SHARPNESS;

  return picture;
}
