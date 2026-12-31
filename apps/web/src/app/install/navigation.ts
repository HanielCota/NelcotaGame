/** The retry link keeps the original invite without copying the room code into the page. */
const OFFLINE = `<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0d1650">
<title>Caju Bravo</title>
<style>
  body { margin:0; min-height:100vh; min-height:100dvh; display:grid; place-items:center;
    background:#0d1650; color:white; font:1.125rem/1.5 system-ui; text-align:center }
  main { padding:24px; max-width:24rem }
  h1 { margin:0; font-size:2.5rem; color:#ffd454 }
  a { display:inline-block; margin-top:12px; padding:12px 24px; border-radius:12px;
    color:#0d1650; background:#ffd454; text-decoration:none; font-weight:bold }
</style>
<main>
  <h1>Caju Bravo</h1>
  <p>Não foi possível conectar ao jogo. Confira sua internet e tente de novo.</p>
  <a href="">Tentar de novo</a>
</main>
</html>`;

function offline(): Response {
  return new Response(OFFLINE, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
    },
  });
}

/** Only a visit to the game needs a fallback. Leave accounts, sockets and assets to the browser. */
export function openGame(request: Request, origin: string): Promise<Response> | null {
  if (request.mode !== "navigate" || request.method !== "GET") {
    return null;
  }

  const url = new URL(request.url);

  if (url.origin !== origin || url.pathname !== "/") {
    return null;
  }

  const timeout = AbortSignal.timeout(15_000);
  const signal =
    typeof AbortSignal.any === "function" ? AbortSignal.any([request.signal, timeout]) : timeout;

  return fetch(request, { signal }).catch(offline);
}
