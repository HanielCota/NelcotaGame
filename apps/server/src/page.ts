import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";

import { createPreviewWriter } from "./preview";

const compressSmallest = promisify(brotliCompress);

/** The two levels above this one take ten times longer and much more memory, for a little less. */
const SMALLEST = { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } };

const FIRST_FILE = "index.html";
/** Limit the number of large models being read and compressed at the same time. */
const FILES_AT_ONCE = 8;

/** Only files with a content hash can keep their cached copies across releases. */
const STABLE_NAMES = new Set(["worker.js", "icon-192.png", "icon-512.png"]);
const KEEP_FOREVER = "public, max-age=31536000, immutable";
const ALWAYS_ASK = "no-cache";

/** Already compressed images and long audio tracks barely shrink, but each copy stays in memory. */
const ENCODED_IMAGES = new Set(["image/jpeg", "image/png", "image/webp"]);
const LONG_AUDIO_BYTES = 100_000;

/** The page loads only its own files. The models open their textures as blobs, and the styles bring the fonts and cursors inside them. */
const PROTECTION = {
  "content-security-policy": [
    "default-src 'self'",
    "connect-src 'self' blob: data:",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; "),
  "referrer-policy": "no-referrer", // the address may have the code of a room
  "x-content-type-options": "nosniff",
};

type Answer = (request: Request) => Response;

export type PageRoutes = Record<string, Answer>;

type Encoding = "br" | "gzip";

function accepts(request: Request, encoding: Encoding): boolean {
  return (request.headers.get("accept-encoding") ?? "").includes(encoding);
}

function headersFor(file: Bun.BunFile, cacheControl: string): Record<string, string> {
  return {
    ...PROTECTION,
    "cache-control": cacheControl,
    "content-type": file.type,
    vary: "accept-encoding",
  };
}

interface Copy {
  encoding: Encoding;
  bytes: Uint8Array<ArrayBuffer>;
}

/**
 * The compressed copies stay in memory, so nothing is compressed twice. The smallest is Brotli, but
 * browsers only accept it over HTTPS.
 */
async function prepareFile(path: string, name: string): Promise<Answer> {
  const file = Bun.file(path);
  const plain = await file.bytes();
  const headers = headersFor(file, STABLE_NAMES.has(name) ? ALWAYS_ASK : KEEP_FOREVER);

  if (
    ENCODED_IMAGES.has(file.type) ||
    (file.type === "audio/mpeg" && plain.length >= LONG_AUDIO_BYTES)
  ) {
    return () => new Response(plain, { headers });
  }

  const smallest = new Uint8Array(await compressSmallest(plain, SMALLEST));
  const copies: Copy[] = [
    { encoding: "br", bytes: smallest },
    { encoding: "gzip", bytes: Bun.gzipSync(plain) },
  ];
  const smaller = copies.filter(({ bytes }) => bytes.length < plain.length);

  return (request) => {
    const copy = smaller.find(({ encoding }) => accepts(request, encoding));

    return copy === undefined
      ? new Response(plain, { headers })
      : new Response(copy.bytes, { headers: { ...headers, "content-encoding": copy.encoding } });
  };
}

/** The page itself changes with the address that was asked for, because of the link preview. */
async function prepareFirst(
  path: string,
  files: readonly string[],
  origin?: string,
): Promise<Answer> {
  const file = Bun.file(path);
  const write = createPreviewWriter(await file.text(), files, origin);
  const headers = headersFor(file, ALWAYS_ASK);

  return (request) => {
    const page = write(request);

    return accepts(request, "gzip")
      ? new Response(Bun.gzipSync(page), { headers: { ...headers, "content-encoding": "gzip" } })
      : new Response(page, { headers });
  };
}

/** The routes of the page that `bun run build` left in a folder. */
export async function readPage(folder: string, origin?: string): Promise<PageRoutes> {
  const names = await Array.fromAsync(new Bun.Glob("*").scan(folder));

  if (!names.includes(FIRST_FILE)) {
    throw new Error(`There is no ${FIRST_FILE} in "${folder}". Run "bun run build" first.`);
  }

  const pending = names.values();
  const routes = new Map<string, Answer>();

  async function prepareNext(): Promise<void> {
    for (const name of pending) {
      const path = `${folder}/${name}`;

      // eslint-disable-next-line no-await-in-loop -- each worker takes one file at a time
      const answer = await (name === FIRST_FILE
        ? prepareFirst(path, names, origin)
        : prepareFile(path, name));

      routes.set(name === FIRST_FILE ? "/" : `/${name}`, answer);
    }
  }

  await Promise.all(Array.from({ length: FILES_AT_ONCE }, prepareNext));

  return Object.fromEntries(routes);
}
