import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;

/** More than enough to paint a whole land a few rows at a time. */
const PICTURES = 200;

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./map-picture.ts", import.meta.url))],
    target: "browser",
  });
  const code = await built.outputs.find(({ kind }) => kind === "entry-point")?.text();

  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/": new Response("<!doctype html>", { headers: { "content-type": "text/html" } }),
      "/file.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
    },
  });
});

afterAll(async () => {
  await server.stop(true);
});

/** Counts the lines that a map paints, and says what is in it in the end. */
const PAINT = `import("/file.js").then(({ createMapPicture }) => {
  const put = CanvasRenderingContext2D.prototype.putImageData;
  let lines = 0;

  CanvasRenderingContext2D.prototype.putImageData = function (image, ...place) {
    lines += image.height;
    put.call(this, image, ...place);
  };

  const count = (act) => {
    lines = 0;
    act();

    return lines;
  };
  const draw = (picture) => picture.canvas.toDataURL();
  const [slow, fast] = [createMapPicture(), createMapPicture()];
  const most = Math.max(
    ...Array.from({ length: ${PICTURES} }, () => count(() => slow.prepare(4))),
  );
  const left = count(() => slow.paint(4));
  const whole = count(() => fast.paint(4));

  return { most, left, whole, isSame: draw(slow) === draw(fast), isEmpty: draw(fast) === draw(createMapPicture()) };
})`;

test(
  "a map that was painted little by little is ready when its phase comes, and is the same map",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate(server.url.href);

    expect(await view.evaluate(PAINT)).toEqual({
      most: 3,
      left: 0,
      whole: 432,
      isSame: true,
      isEmpty: false,
    });
  },
  TEST_MS,
);
