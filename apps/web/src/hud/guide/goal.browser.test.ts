import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html>
  <h2 id="goal-title"></h2>
  <ul id="bosses"></ul>
  <p id="goal-next"></p>
  <p id="news"></p>`;

const NEWS = `document.getElementById("news").textContent`;
const TITLE = `document.getElementById("goal-title").textContent`;
const NEXT = `document.getElementById("goal-next").textContent`;
const PICTURES = `[...document.querySelectorAll("#bosses img")].map(({ alt }) => alt)`;

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./goal.ts", import.meta.url))],
    target: "browser",
  });
  const code = await built.outputs.find(({ kind }) => kind === "entry-point")?.text();

  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/": new Response(PAGE, { headers: { "content-type": "text/html" } }),
      "/file.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
    },
  });
});

afterAll(async () => {
  await server.stop(true);
});

async function openGoal(): Promise<Bun.WebView> {
  const view = new Bun.WebView({ backend: { type: "chrome", url: false } });

  await view.navigate(server.url.href);
  await view.evaluate(`import("/file.js").then(({ createGoal }) => {
    globalThis.goal = createGoal();
  })`);

  return view;
}

test(
  "each defeat is told and marked, and the last one is the victory",
  async () => {
    await using view = await openGoal();

    await view.evaluate(`void (goal.start(), goal.show([], 24.4))`);

    expect(await view.evaluate(NEXT)).toBe("Rainha Maturi, perto da Lagoa: 24 m");

    await view.evaluate(`void goal.show(["queenNut"], 40)`);

    expect(await view.evaluate(NEWS)).toBe("Rainha Maturi fora de combate! Faltam 3 chefes");
    expect(await view.evaluate(NEXT)).toBe("Caju do Brejo, perto do Brejo: 40 m");
    expect(await view.evaluate(PICTURES)).toEqual([
      "Rainha Maturi, fora de combate",
      "Caju do Brejo",
      "Caju Dourado",
      "Caju de Pedra",
      "Cajuzão",
    ]);

    await view.evaluate(
      `void goal.show(["queenNut", "goldCashew", "stoneCashew", "mudCashew"], 50)`,
    );

    expect(await view.evaluate(NEWS)).toBe("O Cajuzão acordou! Ele espera na Roda de Pedra");
    expect(await view.evaluate(TITLE)).toBe("Derrote o Cajuzão");
    expect(await view.evaluate(NEXT)).toBe("Cajuzão, na Roda de Pedra: 50 m");

    await view.evaluate(
      `void goal.show(["queenNut", "goldCashew", "stoneCashew", "mudCashew", "kingCashew"], 0)`,
    );

    expect(await view.evaluate(NEWS)).toBe("Vitória! A campina está livre");
    expect(await view.evaluate(TITLE)).toBe("A campina está livre");
  },
  TEST_MS,
);

test(
  "who enters in the middle of a match hears the goal, and a new match starts from nothing",
  async () => {
    await using view = await openGoal();

    await view.evaluate(`void (goal.start(), goal.show(["queenNut", "goldCashew"], 40))`);

    expect(await view.evaluate(NEWS)).toBe("Derrote os quatro chefes da campina");
    expect(await view.evaluate(NEXT)).toStartWith("Caju do Brejo");

    await view.evaluate(`void (goal.start(), goal.show([], 24))`);

    expect(await view.evaluate(NEWS)).toBe("Derrote os quatro chefes da campina");
    expect(await view.evaluate(NEXT)).toStartWith("Rainha Maturi");
  },
  TEST_MS,
);
