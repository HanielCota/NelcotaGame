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

/** What the page shows for this progress. The rest is a match that has just started. */
function showing(changes: object, now: object = {}): string {
  const progress = {
    phase: 1,
    finale: null,
    defeatedBosses: [],
    freedTrees: [],
    sleep: "asleep",
    losses: 0,
    ...changes,
  };
  const sun = { share: 0, isOnSun: false, missing: [] };

  return `goal.show(${JSON.stringify(progress)}, ${JSON.stringify({ finale: null, meters: 40, sun, rescue: null, ...now })})`;
}

const MINIS = ["queenNut", "goldCashew", "stoneCashew", "mudCashew"];

test(
  "each defeat is told and marked, and its tree comes before the next boss",
  async () => {
    await using view = await openGoal();

    await view.evaluate(`void (goal.start(), ${showing({}, { meters: 24.4 })})`);

    expect(await view.evaluate(COUNT)).toBe("0/5");
    expect(await view.evaluate(NEXT)).toBe("Rainha Maturi, perto da Lagoa: 24 m");

    await view.evaluate(`void ${showing({ defeatedBosses: ["queenNut"] })}`);

    expect(await view.evaluate(NEWS)).toBe("Rainha Maturi caiu! Quebre a casca");
    expect(await view.evaluate(COUNT)).toBe("1/5");
    expect(await view.evaluate(NEXT)).toBe("Árvore da Rainha Maturi: 40 m");
    expect(await view.evaluate(PICTURES)).toEqual([
      "Rainha Maturi, fora de combate, com a árvore ainda presa",
      "Caju do Brejo",
      "Caju Dourado",
      "Caju de Pedra",
      "Cajuzão",
    ]);

    await view.evaluate(
      `void ${showing({ defeatedBosses: ["queenNut"], freedTrees: ["queenNut"] })}`,
    );

    expect(await view.evaluate(NEWS)).toBe("Árvore livre! Faltam 3");
    expect(await view.evaluate(NEXT)).toBe("Caju do Brejo, perto do Brejo: 40 m");
    expect(await view.evaluate(`${PICTURES}[0]`)).toBe("Rainha Maturi, fora de combate");
  },
  TEST_MS,
);

test(
  "the ritual calls the last boss, and its defeat opens the next phase",
  async () => {
    await using view = await openGoal();
    const ready = { defeatedBosses: MINIS, freedTrees: MINIS };

    await view.evaluate(
      `void (goal.start(), ${showing({ ...ready, freedTrees: MINIS.slice(1) })}, ${showing(ready)})`,
    );

    expect(await view.evaluate(NEWS)).toBe("O sol acendeu! Suba no altar");
    expect(await view.evaluate(TITLE)).toBe("Suba no sol do altar");

    await view.evaluate(`void ${showing({ ...ready, sleep: "waking" })}`);

    expect(await view.evaluate(NEWS)).toBe("Cajuzão está acordando!");

    await view.evaluate(`void ${showing({ ...ready, sleep: "awake" }, { meters: 50 })}`);

    expect(await view.evaluate(NEWS)).toBe("Cajuzão acordou!");
    expect(await view.evaluate(TITLE)).toBe("Fase 1: derrote o Cajuzão");
    expect(await view.evaluate(NEXT)).toBe("Cajuzão, na Roda de Pedra: 50 m");

    await view.evaluate(
      `void ${showing({ ...ready, defeatedBosses: [...MINIS, "kingCashew"], sleep: "awake" })}`,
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
    const two = ["queenNut", "goldCashew"];

    await view.evaluate(
      `void (goal.start(), ${showing({ defeatedBosses: two, freedTrees: two })})`,
    );

    expect(await view.evaluate(NEWS)).toBe("Fase 1: Campina do Orvalho");
    expect(await view.evaluate(NEXT)).toStartWith("Caju do Brejo");

    await view.evaluate(`void (goal.start(), ${showing({ phase: 2 })})`);

    expect(await view.evaluate(NEWS)).toBe("Fase 2: Campina do Poente");
    expect(await view.evaluate(NEXT)).toStartWith("Rainha de Brasa");
  },
  TEST_MS,
);

test(
  "a friend on the ground comes before the bosses, and each one is told only once",
  async () => {
    await using view = await openGoal();
    const showRescue = async (rescue: object | null): Promise<void> => {
      await view.evaluate(`void ${showing({}, { rescue })}`);
    };

    const rescue = { names: ["Bia"], lying: "Bia", meters: 30.2, vigilSteps: 0 };

    await showRescue(null);
    await showRescue(rescue);

    expect(await view.evaluate(NEWS)).toBe("Bia caiu! Vá até a fogueira da vila");
    expect(await view.evaluate(TITLE)).toBe("Bia caiu");
    expect(await view.evaluate(NEXT)).toBe("Vá até a fogueira da vila: 30 m");

    await view.evaluate(`document.getElementById("news").replaceChildren()`);
    await showRescue({ ...rescue, meters: 1, vigilSteps: 90 });

    expect(await view.evaluate(NEWS)).toBe("");
    expect(await view.evaluate(NEXT)).toBe("Fique ao lado de Bia, sem levar dano: 4 s");

    await showRescue({ ...rescue, names: ["Bia", "Caio"] });

    expect(await view.evaluate(NEWS)).toBe("Caio caiu! Vá até a fogueira da vila");
    expect(await view.evaluate(TITLE)).toBe("Seus amigos caíram");

    await showRescue(null);

    expect(await view.evaluate(TITLE)).toBe("Fase 1: derrote os chefes");

    await showRescue(rescue);
    await showRescue(null); // nobody sends to the campfire who can no longer help

    expect(await view.evaluate(NEWS)).toBe("");
  },
  TEST_MS,
);
