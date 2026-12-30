import { signUp, type TestServer } from "../apps/server/src/accounts/test-accounts";

const accounts = new Map<string, Promise<string>>();

/** The cookie of an account with this name, which is made the first time. */
export async function cookieOf(game: TestServer, name: string): Promise<string> {
  const cookie = accounts.get(name) ?? signUp(game, name).then((visitor) => visitor.cookie);

  accounts.set(name, cookie);

  return await cookie;
}

/** For the start of the page, which always looks for the same port, which may be busy in the machine of the tests. */
export function findGame({ url: { port } }: TestServer): string {
  return `(() => {
    const RealSocket = window.WebSocket;
    const ask = window.fetch;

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

      if (url === null || !url.pathname.startsWith("/api/auth")) {
        return ask(asked, options);
      }

      url.port = window.isServerDown || sessionStorage.isServerDown ? "1" : "${port}";
      window.asked.push(url.pathname);

      return ask(url, options);
    };
  })()`;
}

/** Signs this view in, as if the person had made the account another day. */
export async function setCookie(view: Bun.WebView, page: URL, cookie: string): Promise<void> {
  const [name = "", value = ""] = cookie.split(/=(.*)/s);

  await view.cdp("Network.setCookie", { name, value, url: page.href, httpOnly: true });
}
