import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";

import Negotiator from "negotiator";
import pMap from "p-map";

import { createPreviewWriter } from "./preview";

const compressSmallest = promisify(brotliCompress);

/** The two levels above this one take ten times longer and much more memory, for a little less. */
const SMALLEST = { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } };

const FIRST_FILE = "index.html";
/** Limit the number of large models being read and compressed at the same time. */
const FILES_AT_ONCE = 8;

/** Already compressed images and long audio tracks barely shrink, but each copy stays in memory. */
const ENCODED_IMAGES = new Set(["image/jpeg", "image/png", "image/webp"]);
const LONG_AUDIO_BYTES = 100_000;

/** Only files with a content hash can keep their cached copies across releases. */
const STABLE_NAMES = new Set([
  "sentry.js",
  "transcode.js",
  "basis.wasm",
  "worker.js",
  "icon-192.png",
  "icon-512.png",
]);
const KEEP_FOREVER = "public, max-age=31536000, immutable";
const ALWAYS_ASK = "no-cache";

/** The page loads only its own files. The models open their textures as blobs, and the styles bring the fonts and cursors inside them. */
const PROTECTION = {
  "content-security-policy": [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self'",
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

/** Negotiator supports server preference on ties since 1.0, ahead of its type declarations. */
interface EncodingNegotiator {
  encoding(choices: string[], options: { preferred: readonly Encoding[] }): string | undefined;
}

function chooseEncoding(
  request: Request,
  available: readonly Encoding[],
): Encoding | "identity" | null {
  const header = request.headers.get("accept-encoding") ?? "";
  const negotiator: EncodingNegotiator = new Negotiator({ headers: { "accept-encoding": header } });
  const chosen = negotiator.encoding([...available, "identity"], { preferred: available });

  return chosen === "gzip" || chosen === "br" || chosen === "identity" ? chosen : null;
}

function unacceptable(): Response {
  return new Response(null, { status: 406, headers: { vary: "accept-encoding" } });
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
    return (request) =>
      chooseEncoding(request, []) === null ? unacceptable() : new Response(plain, { headers });
  }

  const smallest = new Uint8Array(await compressSmallest(plain, SMALLEST));
  const copies: Copy[] = [
    { encoding: "br", bytes: smallest },
    { encoding: "gzip", bytes: Bun.gzipSync(plain) },
  ];
  const smaller = copies.filter(({ bytes }) => bytes.length < plain.length);

  const available = smaller.map(({ encoding }) => encoding);

  return (request) => {
    const chosen = chooseEncoding(request, available);

    if (chosen === null) {
      return unacceptable();
    }

    const copy = smaller.find(({ encoding }) => encoding === chosen);

    return copy === undefined
      ? new Response(plain, { headers })
      : new Response(copy.bytes, { headers: { ...headers, "content-encoding": copy.encoding } });
  };
}

/** Published pages report by default when the project has a destination. */
export function reportingDsn(variables: Record<string, string | undefined>): string | undefined {
  if (variables["SENTRY_ENABLED"]?.trim().toLowerCase() === "false") {
    return undefined;
  }

  return variables["SENTRY_BROWSER_DSN"]?.trim();
}

/** Accept a public project key only. No secret, query, fragment or custom path. */
function reportingTarget(value = ""): URL | null {
  const dsn = value.trim();

  if (dsn === "") {
    return null;
  }

  const url = URL.parse(dsn);

  if (
    url === null ||
    url.protocol !== "https:" ||
    !/^[a-z0-9.-]+$/i.test(url.hostname) ||
    !/^[a-z0-9]{8,64}$/i.test(url.username) ||
    url.password !== "" ||
    !/^\/\d{1,24}$/.test(url.pathname) ||
    /[?#]/.test(url.href)
  ) {
    throw new Error("SENTRY_BROWSER_DSN must be a public HTTPS project DSN.");
  }

  return url;
}

/** The page itself changes with the address that was asked for, because of the link preview. */
async function prepareFirst(
  path: string,
  files: readonly string[],
  target: URL | null,
  origin?: string,
): Promise<Answer> {
  const file = Bun.file(path);
  let html = await file.text();
  const headers = headersFor(file, ALWAYS_ASK);

  if (target !== null) {
    if (!files.includes("sentry.js")) {
      throw new Error("Missing browser monitoring bundle.");
    }

    const script = `<script type="module" src="/sentry.js" data-dsn="${target.href}"></script>`;

    html = new HTMLRewriter()
      .on("head", {
        element(head) {
          head.prepend(script, { html: true });
        },
      })
      .transform(html);
    headers["content-security-policy"] = PROTECTION["content-security-policy"].replace(
      "connect-src 'self'",
      `connect-src 'self' ${target.origin}`,
    );
  }

  const write = createPreviewWriter(html, files, origin);

  return (request) => {
    const encoding = chooseEncoding(request, ["gzip"]);

    if (encoding === null) {
      return unacceptable();
    }

    const page = write(request);

    return encoding === "gzip"
      ? new Response(Bun.gzipSync(page), { headers: { ...headers, "content-encoding": "gzip" } })
      : new Response(page, { headers });
  };
}

/** The routes of the page that `bun run build` left in a folder. */
export async function readPage(folder: string, origin?: string, dsn?: string): Promise<PageRoutes> {
  const target = reportingTarget(dsn);
  const manifest = Bun.file(`${folder}/.assets`);
  const files = await Array.fromAsync(new Bun.Glob("*").scan(folder));
  const published = (await manifest.exists()) ? new Set((await manifest.text()).split("\n")) : null;
  const names = published === null ? files : files.filter((file) => published.has(file));

  if (published !== null && names.length !== published.size) {
    throw new Error('Incomplete page. Run "bun run build" first.');
  }

  if (!names.includes(FIRST_FILE)) {
    throw new Error(`There is no ${FIRST_FILE} in "${folder}". Run "bun run build" first.`);
  }

  const routes = await pMap(
    names,
    async (name) => {
      const path = `${folder}/${name}`;
      const answer = await (name === FIRST_FILE
        ? prepareFirst(path, names, target, origin)
        : prepareFile(path, name));

      return [name === FIRST_FILE ? "/" : `/${name}`, answer] as const;
    },
    { concurrency: FILES_AT_ONCE },
  );

  return Object.fromEntries(routes);
}
