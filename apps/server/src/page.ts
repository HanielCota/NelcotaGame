import { createPreviewWriter } from "./preview";

const FIRST_FILE = "index.html";

/** Every other file has a name that changes with its content, so a copy of it never gets old. */
const KEEP_FOREVER = "public, max-age=31536000, immutable";
const ALWAYS_ASK = "no-cache";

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

function acceptsGzip(request: Request): boolean {
  return (request.headers.get("accept-encoding") ?? "").includes("gzip");
}

function headersFor(file: Bun.BunFile, cacheControl: string): Record<string, string> {
  return {
    ...PROTECTION,
    "cache-control": cacheControl,
    "content-type": file.type,
    vary: "accept-encoding",
  };
}

/** The compressed copy stays in memory, so nothing is compressed twice. */
async function prepareFile(path: string): Promise<Answer> {
  const file = Bun.file(path);
  const plain = await file.bytes();
  const small = Bun.gzipSync(plain);
  const headers = headersFor(file, KEEP_FOREVER);

  return (request) =>
    small.length < plain.length && acceptsGzip(request)
      ? new Response(small, { headers: { ...headers, "content-encoding": "gzip" } })
      : new Response(plain, { headers });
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

    return acceptsGzip(request)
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

  const routes = await Promise.all(
    names.map(async (name): Promise<[string, Answer]> => {
      const path = `${folder}/${name}`;

      return name === FIRST_FILE
        ? ["/", await prepareFirst(path, names, origin)]
        : [`/${name}`, await prepareFile(path)];
    }),
  );

  return Object.fromEntries(routes);
}
