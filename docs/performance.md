# Game performance

## Local measurements

These are elapsed times for fixed workloads on one Windows machine with Bun 1.5.0. The baseline is `4528f0e`. Use production bundles and the same inputs on both revisions. Warm each workload once and take the median of five runs unless specified. These measurements do not predict frame rates on a phone.

| Workload                                                        |     Before |      After |
| --------------------------------------------------------------- | ---------: | ---------: |
| 100 full waiting rooms, 600 steps each                          |    58.8 ms |     6.8 ms |
| Five four-player matches, 600 steps each, including JSON output |   706.4 ms |   274.2 ms |
| JSON characters sent in those five matches                      | 27,739,400 | 19,314,745 |
| Decode 2,000 states and interpolate 6,000 pictures              |   207.9 ms |   149.3 ms |
| Locate wet ground tiles 20 times                                |   216.1 ms |    81.8 ms |
| Build all 256 ground meshes, median of seven runs               |   101.4 ms |    68.9 ms |
| Read all hero upgrades 2,000 times                              |    75.3 ms |    22.9 ms |
| Read the shop and one hero's upgrades 2,000 times               |    60.4 ms |    22.1 ms |

For the matches, start phase 3 with seed 1. Place the swordswoman, archer, maid and a second swordswoman at the crossroads, marsh, stone circle and ranch respectively. On each step, walk along the cosine and sine of `step / 104 + playerIndex`, starting both counters at zero. Ask for a swing every 36 steps. Replay the first player's states ten times for the client measurement. The database runs use an in-memory SQLite account with all fifteen upgrades at level two.

In the in-app browser, 1,000 world matrix updates of the 1,369 scenery objects took 37.5 ms before and 10.1 ms after, using the median of seven runs. This measures transform updates alone. The meadow stays at the world origin and animates through shaders. Keep objects that move on the CPU outside that static group.

## Six heroes and four lands

The same machine and rules for the measurements, with the baseline at `70c9f39`. The scene ran on a stand-in for the graphics card that counts what it is asked to do, so these are times of JavaScript on a computer. Nobody measured the graphics card itself or a phone.

| Workload                                                        |    Before |                          After |
| --------------------------------------------------------------- | --------: | -----------------------------: |
| One step of twelve fights, all the phases and heroes, summed    |   1.04 ms |                        0.87 ms |
| JSON characters of one state                                    |     7,259 |                          4,571 |
| `render` of a picture in the third phase, two people            |   1.64 ms |                        0.80 ms |
| Hidden objects placed again in each picture                     |     4,985 |                          1,144 |
| Longest pause while the beach is made, during the rest          |    134 ms |                          29 ms |
| Longest pause while the backlands are made, during the rest     |    137 ms |                          18 ms |
| Paints made in the first picture of the beach and the backlands |   5 and 6 |                        0 and 0 |
| Map of a new land, painted when its phase starts                | 55-123 ms | 3 of 432 lines in each picture |

- **What is at rest does not travel.** `AT_REST` in the protocol has the usual value of each thing about an enemy, and the page fills in what did not arrive. A new field of an enemy that is almost always the same goes there too.
- **What is hidden is not placed.** Three.js places every part of the scene in each picture, also the hidden ones. `restWhileHidden` skips them, and both pools and the bodies of the people already use it. Use it on anything else with many parts that is hidden most of the time, but not on what somebody else reads the `matrixWorld` of while it is hidden.
- **A land is prepared whole.** `compileAsync` ignores what is hidden or out of the view, and a land that is being prepared is always out of the view. `whileShownToAnyLens` shows all of it only for that moment.
- **Long work is split.** Somebody is playing while the next land is made. `doInPieces` lets the page draw after every 8 ms of work, and the picture of the map paints a few lines at a time.

The row about `render` leaves the shadows out: outside the loop of the renderer they are drawn only once, unless `nodeFrame.update()` runs before each picture. With them, the same comparison on a busier machine still took less than half of the time in each pair of runs: 9.3 and 7.4 ms before, 3.9 and 2.1 ms after.

## What each setting saves

Four people fight in the second phase, from the same start, and every picture counts. The stand-in for the graphics card counts what each one asks for. The time that a real card takes depends on it, and nobody measured one.

| Settings                 | Drawings in a picture | Triangles |
| ------------------------ | --------------------: | --------: |
| Everything on            |                   459 | 3,101,139 |
| Without the team effects |                   429 | 3,081,997 |
| Without the decoration   |                   417 | 2,929,047 |
| Without the shadows      |                   283 | 1,958,334 |
| Without the three        |                   223 | 1,774,404 |

- The team effects are few drawings that cover much of the screen, one over the other, so they cost more than these numbers say.
- The sharpness and the limit of pictures change none of these numbers. Half of the sharpness is a quarter of the pixels, and a limit of 30 on a screen of 60 Hz is half of the pictures.
- What is only decoration goes through `asDecoration`, which puts it in a layer that the camera and the sun may ignore.

## Checks when changing the map or protocol

- Preserve obstacle order when a push crosses into another cell. Compare collision, push and arrow results on a quarter-meter grid from -50 to 50 on both axes, with radii 0, 0.35, 1.05 and 2.5.
- Compare positions, normals and indices of every ground tile and all eight terrain texture channels. The two common water depths share shoreline calculations. Intermediate depths still use the original search.
- Only the initial fruit shares the frozen `RIPE` action. Each client knows those positions from the phase. Send falling and regrowing fruit and the king as usual, including when someone joins late. In the first match, removing just the 9,814 redundant initial fruit records from the baseline left all 800 messages identical.
- Compare the same clean page build for compression. Skipping duplicate encodings of raster images and large MP3 files removed 12,593,483 bytes of retained response bodies across 166 routes. A client requesting every file with Brotli support would transfer 64,649 additional bytes. This counts stored payloads, excluding runtime overhead.

## Production models and textures

Run `bun run build` to optimize each GLB from the source files. [glTF Transform](https://gltf-transform.dev/modules/extensions/classes/EXTMeshoptCompression) applies Meshopt compression without quantizing vertex attributes. The build also resizes embedded WebP images over 1,536 pixels on their longest side when that saves bytes. The smaller of the original and rebuilt GLB is published. Keep editing the originals.

The table uses the 47 assets present at `e418abd`. Including Caetano and his katana from `976e890`, the 49 models go from 32,796,308 to 20,763,184 bytes on disk and from 18,454,166 to 17,442,322 bytes with Brotli quality 9.

| Payload                                       | Original bytes | Published bytes | Savings |
| --------------------------------------------- | -------------: | --------------: | ------: |
| 47 GLBs on disk                               |     30,215,820 |      19,022,012 |   37.0% |
| Same GLBs with gzip                           |     18,538,139 |      16,283,680 |   12.2% |
| Same GLBs with Brotli quality 9               |     16,956,857 |      16,079,772 |    5.2% |
| Swordswoman GLB with Brotli quality 9         |      1,486,963 |       1,344,533 |    9.6% |
| Seven alternative outfit images, WebP to KTX2 |      2,311,388 |       2,095,916 |    9.3% |

Sum the compressed lengths of individual files in `dist/page/.assets` and match their names to the sources without the build hash. The totals exclude scripts, the one-time decoder download and HTTP headers. A player only loads the models needed by the scene. The six resized body textures bring the total number of embedded base-level pixels from 44,480,512 to 33,470,464.

After editing outfit WebP images, run `bun run assets:outfits` and commit their generated KTX2 files under `outfits/gpu`. The production worker uses [Basis Universal](https://www.npmjs.com/package/@h00w/basis-universal-transcoder) for BC7, BC3 or ETC2, with 11 mip levels for the current 1,536-pixel images. WebP remains available in development, on unsupported devices and after a decoding failure. A full mip chain at 8 bits per pixel takes about 3 MiB per compressed outfit, compared with about 21.3 MiB for the 2,048-pixel image decoded to RGBA8. These are estimates of texture data alone.

## Frame measurements

Run `bun run dev`, open [the local game with metrics](http://localhost:4180/?stats) and start a solo match. [stats-gl](https://github.com/RenaudRohlinger/stats-gl) measures FPS and CPU time around rendering. Three.js GPUTimer samples GPU time twice a second. A dash means no result yet or no timer support. The other figures show renderer-tracked memory, textures, draw calls and triangles. Use the same map, resolution, settings and camera for comparisons. The production build excludes the metrics panel.

## Multiplayer load

Install [Grafana k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) on PATH or set `K6_BIN` to its executable. The local test used k6 2.4.0. Run `bun run load` for [MessagePack](https://github.com/msgpack/msgpack-javascript) and `bun run load --json` for the original format. Set `LOAD_ROOMS` from 1 to 100 to adjust the default of 50. The runner starts a temporary loopback server with synthetic identities. Each virtual user opens one room with four WebSockets and sends movement and attacks for ten seconds. The generator defaults to three Go threads for simultaneous execution unless `GOMAXPROCS` is set.

Only match states opt into binary encoding via `?state=msgpack-v1`. Older clients keep receiving JSON. Both formats use the same validation. The test checks that all players join, stay connected and receive at least 120 states each in the requested format. It also checks that the 95th percentile of intervals between state messages is under 150 ms. This is a local regression target. The interval includes scheduling and server tick delays. It measures neither a round trip nor production capacity.

A local 200-player run on Windows completed with all players in both formats. The JSON run averaged 2,513 bytes per state and the binary run averaged 1,777 bytes, about 29% less. Their p95 intervals were 82 ms and 136 ms respectively. Time to first state at p95 was 296 ms and 671 ms respectively. These are separate, live matches. Workloads vary with timing. Another 200-player binary run reached 193 ms between updates at p95. Repeat on an idle host before drawing conclusions about capacity or latency. The generator and server share CPU time.
