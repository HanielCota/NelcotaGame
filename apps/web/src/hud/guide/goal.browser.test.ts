import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html>
  <h2 id="goal-title"></h2>
  <ul id="bosses"></ul>
  <p id="goal-count"></p>
  <p id="goal-next"></p>
  <div id="chestnuts"><span></span><span></span><span></span><span></span><span></span></div>
  <p id="news"></p>`;

const NEWS = `document.getElementById("news").textContent`;
const TITLE = `document.getElementById("goal-title").textContent`;
const COUNT = `document.getElementById("goal-count").textContent`;
const NEXT = `document.getElementById("goal-next").textContent`;
const HELD = `document.querySelectorAll("#chestnuts [data-held]").length`;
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
  "each defeat is told and marked, and the king opens the next phase",
  async () => {
    await using view = await openGoal();

    await view.evaluate(
      `void (goal.start(), goal.show({ phase: 1, defeatedBosses: [], losses: 0, finale: null }, 24.4, null))`,
    );

    expect(await view.evaluate(COUNT)).toBe("0/5");
    expect(await view.evaluate(NEXT)).toBe("Rainha Maturi, perto da Lagoa: 24 m");

    await view.evaluate(
      `void goal.show({ phase: 1, defeatedBosses: ["queenNut"], losses: 0, finale: null }, 40, null)`,
    );

    expect(await view.evaluate(NEWS)).toBe("Rainha Maturi fora de combate! Faltam 3 chefes");
    expect(await view.evaluate(COUNT)).toBe("1/5");
    expect(await view.evaluate(NEXT)).toBe("Caju do Brejo, perto do Brejo: 40 m");
    expect(await view.evaluate(PICTURES)).toEqual([
      "Rainha Maturi, fora de combate",
      "Caju do Brejo",
      "Caju Dourado",
      "Caju de Pedra",
      "Cajuzão",
    ]);

    await view.evaluate(
      `void goal.show({ phase: 1, defeatedBosses: ["queenNut", "goldCashew", "stoneCashew", "mudCashew"], losses: 0, finale: null }, 50, null)`,
    );

    expect(await view.evaluate(NEWS)).toBe("Cajuzão acordou! Ele espera na Roda de Pedra");
    expect(await view.evaluate(TITLE)).toBe("Fase 1: derrote o Cajuzão");
    expect(await view.evaluate(NEXT)).toBe("Cajuzão, na Roda de Pedra: 50 m");

    await view.evaluate(
      `void goal.show({ phase: 1, defeatedBosses: ["queenNut", "goldCashew", "stoneCashew", "mudCashew", "kingCashew"], losses: 0, finale: null }, 0, null)`,
    );

    expect(await view.evaluate(NEWS)).toBe("Cajuzão soltou a castanha! A Campina do Poente vem aí");
    expect(await view.evaluate(TITLE)).toBe("Fase 1 vencida");
    expect(await view.evaluate(HELD)).toBe(1);
    expect(await view.evaluate(NEXT)).toBe("A castanha brilha, e o dia passa.");
  },
  TEST_MS,
);

test(
  "who enters in the middle of a match hears the phase, and a new one starts from nothing",
  async () => {
    await using view = await openGoal();

    await view.evaluate(
      `void (goal.start(), goal.show({ phase: 1, defeatedBosses: ["queenNut", "goldCashew"], losses: 0, finale: null }, 40, null))`,
    );

    expect(await view.evaluate(NEWS)).toBe("Fase 1: Campina do Orvalho");
    expect(await view.evaluate(NEXT)).toStartWith("Caju do Brejo");

    await view.evaluate(
      `void (goal.start(), goal.show({ phase: 2, defeatedBosses: [], losses: 0, finale: null }, 24, null))`,
    );

    expect(await view.evaluate(NEWS)).toBe("Fase 2: Campina do Poente");
    expect(await view.evaluate(NEXT)).toStartWith("Rainha de Brasa");
  },
  TEST_MS,
);

test(
  "a friend on the ground comes before the bosses, and is told only once",
  async () => {
    await using view = await openGoal();
    const showRescue = async (rescue: object | null): Promise<void> => {
      await view.evaluate(
        `void goal.show({ phase: 1, defeatedBosses: [], losses: 0, finale: null }, 24, ${JSON.stringify(rescue)})`,
      );
    };

    const rescue = { phase: 1, names: ["Bia"], meters: 30.2, vigilSteps: 0 };

    await showRescue(null);
    await showRescue(rescue);

    expect(await view.evaluate(NEWS)).toBe("Bia caiu! Vá até o altar");
    expect(await view.evaluate(TITLE)).toBe("Bia caiu");
    expect(await view.evaluate(NEXT)).toBe("Vá até o altar, na Roda de Pedra: 30 m");

    await view.evaluate(`document.getElementById("news").replaceChildren()`);
    await showRescue({ ...rescue, meters: 1, vigilSteps: 90 });

    expect(await view.evaluate(NEWS)).toBe("");
    expect(await view.evaluate(NEXT)).toBe("Fique no altar, sem levar dano: 4 s");

    await showRescue(null);

    expect(await view.evaluate(TITLE)).toBe("Fase 1: derrote os chefes");
  },
  TEST_MS,
);
