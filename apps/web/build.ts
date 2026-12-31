import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: { outdir: { type: "string", default: "dist/page" } },
});
const app = "./apps/web/src/app";
const art = "./apps/web/assets/preview";

await Bun.$`bun build ${app}/index.html ${app}/install/worker.ts ${art}/card.jpg --production --root=${app} --entry-naming='[name].[ext]' --outdir=${values.outdir}`;

// The browser reads these names directly from the manifest, outside the bundler.
await Promise.all(
  ["icon-192.png", "icon-512.png"].map((name) =>
    Bun.write(`${values.outdir}/${name}`, Bun.file(`${art}/${name}`)),
  ),
);
