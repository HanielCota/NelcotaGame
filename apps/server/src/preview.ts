import { parse } from "node:path";

import { readRoomCode, ROOM_PARAMETER } from "@nelcota/protocol";

const ADDRESS = `meta[property="og:url"]`;
const IMAGE = `meta[property="og:image"]`;

/** What the text becomes when the link is an invite. */
const INVITE_TEXT = "data-invite";

function findBuiltFile(source: string, files: readonly string[]): string {
  const { name, ext } = parse(source);
  const built = files.find((file) => file.startsWith(`${name}-`) && file.endsWith(ext));

  if (built === undefined) {
    throw new Error(`The build has no copy of "${source}", the image of the link preview.`);
  }

  return built;
}

/** Bun does not read the address of a `<meta>`, so the build receives the image as one more file. */
function nameBuiltImage(page: string, files: readonly string[]): string {
  return new HTMLRewriter()
    .on(IMAGE, {
      element(image) {
        const source = image.getAttribute("content") ?? "";

        image.setAttribute("content", `/${findBuiltFile(source, files)}`);
      },
    })
    .transform(page);
}

/** The address that was shared, without what others added to it, such as the marks of an ad. */
function readSharedAddress(
  request: Request,
  origin?: string,
): { address: URL; isInvite: boolean } | null {
  const asked = URL.parse(request.url);

  if (asked === null) {
    return null; // the visitor sent a host that is not one
  }

  const room = readRoomCode(asked.searchParams.get(ROOM_PARAMETER) ?? "");
  const address = new URL("/", origin ?? asked);

  // The proxy receives the HTTPS and talks to this server without it.
  if (origin === undefined && request.headers.get("x-forwarded-proto") === "https") {
    address.protocol = "https:";
  }

  if (room !== null) {
    address.searchParams.set(ROOM_PARAMETER, room);
  }

  return { address, isInvite: room !== null };
}

/**
 * Completes what an app shows when somebody shares the link. It only opens an image by the whole
 * address, which the build does not know.
 */
export function createPreviewWriter(
  page: string,
  files: readonly string[],
  origin?: string,
): (request: Request) => string {
  const built = nameBuiltImage(page, files);

  return (request) => {
    const shared = readSharedAddress(request, origin);

    if (shared === null) {
      return built;
    }

    const { address, isInvite } = shared;

    return new HTMLRewriter()
      .on(ADDRESS, {
        element(tag) {
          tag.setAttribute("content", address.href);
        },
      })
      .on(IMAGE, {
        element(tag) {
          tag.setAttribute("content", new URL(tag.getAttribute("content") ?? "", address).href);
        },
      })
      .on(`meta[${INVITE_TEXT}]`, {
        element(tag) {
          const text = isInvite ? tag.getAttribute(INVITE_TEXT) : null;

          tag.removeAttribute(INVITE_TEXT);

          if (text !== null) {
            tag.setAttribute("content", text);
          }
        },
      })
      .transform(built);
  };
}
