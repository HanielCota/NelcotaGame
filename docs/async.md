# Asynchronous work

## What must stay in order

| Area                    | What can overlap                                                                                                     | What ends or invalidates the work                                                                                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                 | The first session lookup runs while the scene loads. The forms share one pending account change.                     | A later session read supersedes an earlier read. Editing or resetting a form invalidates its pending feedback. A submitted change can still take effect on the server.                                     |
| Preferences             | New choices are combined while a save is pending. Hiding the page can flush independent fields.                      | The same field waits for its earlier write. A rejected save releases the queue. Failed fields travel with the next change, and signing out discards the old queue.                                         |
| Shop and upgrades       | A balance update can arrive during a purchase. Returning from a match can start a profile read.                      | Starting payment invalidates earlier reads. Only the latest refresh for the same inventory can apply. A lost reply leads to a balance check. Never replay the purchase automatically.                      |
| Friends and invitations | Contact replies follow the order of requests sent on the same socket. The clipboard can finish after a room change.  | A failed send takes no reply slot. A disconnect or timeout releases pending requests. Changing rooms invalidates copy feedback. Reopening the friends window invalidates messages from the previous visit. |
| Audio                   | A pending download can serve more than one selection.                                                                | Only the most recent selection starts a loop, including when a player selects the same track again. A failed download leaves the cache so a later selection can retry.                                     |
| Scene                   | The water texture, terrain, characters and other models can load together.                                           | The initial file stage has a 90 second deadline. Failure stops progress reporting, aborts supported loaders and stops terrain work at the next pause. Graphics compilation restores culling on failure.    |
| Server                  | Up to eight page files are read and compressed at once. Room updates, contact news and payouts have separate timers. | Shutdown stops those timers, closes the listener and attempts the final payout once. Repeated shutdown requests share the same promise. The process closes SQLite even if stopping fails.                  |

## Verification

`bun run verify` checks formatting, lint, types and the non-browser tests. Tests beside the code exercise interrupted saves, overlapping writes, contact replies, session revocation, file cancellation and shutdown. The production build is exercised by `tests/link-preview.test.ts`.

`tests/late-answers.browser.test.ts` runs the real controls with delayed replies from `tests/late-answers.ts`. It checks the invite label after a room change, new input and late errors in the friends window, overlapping account submissions, reopening an account form and returning to a pending audio loop. It counts starts with a silent buffer.

The file deadline does not cover graphics driver initialization or shader compilation. Some image loaders can finish after cancellation. Closing a page cannot guarantee that a pending write reached the server. Keep the server authoritative when the page opens again.

## References

The implementation uses [Three.js LoadingManager](https://threejs.org/docs/pages/LoadingManager.html) from Three.js 0.188.0, [Bun HTTP server shutdown](https://bun.sh/docs/runtime/http/server) from Bun 1.5.0 and [AbortSignal.any](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static) where available. The send result and reconnect behavior were checked against the installed `partysocket/ws` 1.3.0 implementation.
