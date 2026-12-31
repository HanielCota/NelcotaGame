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

## Checks when changing the map or protocol

- Preserve obstacle order when a push crosses into another cell. Compare collision, push and arrow results on a quarter-meter grid from -50 to 50 on both axes, with radii 0, 0.35, 1.05 and 2.5.
- Compare positions, normals and indices of every ground tile and all eight terrain texture channels. The two common water depths share shoreline calculations. Intermediate depths still use the original search.
- Only the initial fruit shares the frozen `RIPE` action. Each client knows those positions from the phase. Send falling and regrowing fruit and the king as usual, including when someone joins late. In the first match, removing just the 9,814 redundant initial fruit records from the baseline left all 800 messages identical.
- Compare the same clean page build for compression. Skipping duplicate encodings of raster images and large MP3 files removed 12,593,483 bytes of retained response bodies across 166 routes. A client requesting every file with Brotli support would transfer 64,649 additional bytes. This counts stored payloads, excluding runtime overhead.
