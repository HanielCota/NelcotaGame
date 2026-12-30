import { signUp, type TestServer } from "../apps/server/src/accounts/test-accounts";
import { type Opening, openPage } from "../apps/web/src/app/test-page";
import type { Quality } from "../apps/web/src/hud/menu/settings";
import { PROFILE_PATH } from "../packages/protocol/src/protocol";

const accounts = new WeakMap<TestServer, Map<string, Promise<string>>>();

/** The cookie of an account with this name, which is made the first time. */
export async function cookieOf(game: TestServer, name: string): Promise<string> {
  const cookies = accounts.get(game) ?? new Map<string, Promise<string>>();
  const cookie = cookies.get(name) ?? signUp(game, name).then((visitor) => visitor.cookie);

  accounts.set(game, cookies);
  cookies.set(name, cookie);

  return await cookie;
}

/** The account of who already has a cookie. */
export function accountOf({ database }: TestServer, name: string): string {
  const account = database.$client
    .query<{ id: string }, [string]>("select id from user where name = ?")
    .get(name);

  if (account === null) {
    throw new Error(`Nobody is called "${name}".`);
  }

  return account.id;
}

/**
 * For the start of the page, which always looks for the same port, which may be busy in the machine
 * of the tests. Without a graphics card each picture takes long, so who never chose a quality has the
 * light one, and only tests about the drawing need more.
 */
export function findGame({ url: { port } }: TestServer, quality: Quality = "light"): string {
  return `(() => {
    const RealSocket = window.WebSocket;
    const ask = window.fetch;

    const readProfile = async (answer) => {
      if (!answer.ok || answer.status === 204) {
        return answer;
      }

      const { preferences, ...profile } = await answer.json();

      return Response.json({
        ...profile,
        preferences: { ...preferences, quality: preferences.quality ?? "${quality}" },
      });
    };

    window.asked = [];
    window.WebSocket = class extends RealSocket {
      constructor(address) {
        const url = new URL(address);

        url.port = "${port}";
        super(url);

        if (url.pathname === "/match") {
          window.lastSocket = this;
        }

        if (url.pathname === "/contacts") {
          window.lastContacts = this;
        }
      }
    };
    window.fetch = (asked, options) => {
      const url = URL.parse(String(asked)); // the files of the game come as a Request, and stay as they are

      if (url === null || !url.pathname.startsWith("/api/")) {
        return ask(asked, options);
      }

      url.port = window.isServerDown || sessionStorage.isServerDown ? "1" : "${port}";
      window.asked.push(url.pathname);

      const answer = ask(url, options);

      return url.pathname === "${PROFILE_PATH}" ? answer.then(readProfile) : answer;
    };
  })()`;
}

/** Signs this view in, as if the person had made the account another day. */
export async function setCookie(view: Bun.WebView, page: URL, cookie: string): Promise<void> {
  const [name = "", value = ""] = cookie.split(/=(.*)/s);

  await view.cdp("Network.setCookie", { name, value, url: page.href, httpOnly: true });
}

interface Visit extends Omit<Opening, "prepare"> {
  /** Each name has its own account, with its own coins and choices. */
  readonly name: string;
  readonly quality?: Quality;
}

/** The page of the game, with somebody signed in. */
export async function openAs(
  { pages, game }: { pages: Bun.Server<undefined>; game: TestServer },
  { name, quality, script = "", ...opening }: Visit,
): Promise<Bun.WebView> {
  const cookie = await cookieOf(game, name);

  return await openPage(pages.url.href, {
    ...opening,
    script: `${findGame(game, quality)};\n${script}`,
    async prepare(view) {
      await setCookie(view, pages.url, cookie);
    },
  });
}
