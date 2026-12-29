import { lerp } from "./blend";

/* Ken Perlin's improved noise of 2002 (https://cs.nyu.edu/~perlin/noise/). It is here because the
   server also needs the map, and the noise of Three.js belongs to the screen. */

// prettier-ignore
const SHUFFLED = [
  151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180,
];

// Twice, so a sum of two places never passes the end.
const PLACES = new Uint8Array([...SHUFFLED, ...SHUFFLED]);

const placeAt = (index: number): number => PLACES[index] ?? 0;

function fade(share: number): number {
  return share * share * share * (share * (share * 6 - 15) + 10);
}

/** How much one corner of the cube pulls, in one of twelve directions. */
function pull(corner: number, x: number, y: number, z: number): number {
  const direction = corner & 15;
  const first = direction < 8 ? x : y;
  const alongX = direction === 12 || direction === 14;
  const side = alongX ? x : z;
  const second = direction < 4 ? y : side;

  return ((direction & 1) === 0 ? first : -first) + ((direction & 2) === 0 ? second : -second);
}

/**
 * Soft hills and valleys from about -1 to 1, always the same in the same point. The eight corners
 * are written one by one because the ground is asked about thousands of times, and creates nothing.
 */
export function noiseAt(x: number, y: number, z: number): number {
  const floorX = Math.floor(x);
  const floorY = Math.floor(y);
  const floorZ = Math.floor(z);
  const inX = x - floorX;
  const inY = y - floorY;
  const inZ = z - floorZ;
  const acrossX = fade(inX);
  const acrossY = fade(inY);

  const deep = floorZ & 255;
  const left = placeAt(floorX & 255) + (floorY & 255);
  const right = placeAt((floorX & 255) + 1) + (floorY & 255);
  const leftLow = placeAt(left) + deep;
  const leftHigh = placeAt(left + 1) + deep;
  const rightLow = placeAt(right) + deep;
  const rightHigh = placeAt(right + 1) + deep;

  const nearLow = lerp(
    pull(placeAt(leftLow), inX, inY, inZ),
    pull(placeAt(rightLow), inX - 1, inY, inZ),
    acrossX,
  );
  const nearHigh = lerp(
    pull(placeAt(leftHigh), inX, inY - 1, inZ),
    pull(placeAt(rightHigh), inX - 1, inY - 1, inZ),
    acrossX,
  );
  const farLow = lerp(
    pull(placeAt(leftLow + 1), inX, inY, inZ - 1),
    pull(placeAt(rightLow + 1), inX - 1, inY, inZ - 1),
    acrossX,
  );
  const farHigh = lerp(
    pull(placeAt(leftHigh + 1), inX, inY - 1, inZ - 1),
    pull(placeAt(rightHigh + 1), inX - 1, inY - 1, inZ - 1),
    acrossX,
  );

  return lerp(lerp(nearLow, nearHigh, acrossY), lerp(farLow, farHigh, acrossY), fade(inZ));
}
