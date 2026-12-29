# Quarantined browser journeys

Cases tagged `@quarantine` do not run in pull request or merge queue jobs
(`playwright.ci.config.mjs`). They run in the nightly CI and in the flake check
(`COLMENIS_RUN_QUARANTINED=1`). Each one ejected unrelated pull requests from the
merge queue with a failure that did not reproduce on retry. Fix the cause, then
remove the tag and the entry.

| Spec and case | Engine | Quarantined | Failure seen in CI |
| --- | --- | --- | --- |
| `new-message-boundary.spec.mjs` "keeps a reader at the end when the slow head read brings a message with the line" | chromium | 2026-12-29 | `unread` was false after the fake clock ran 1s (run 52430371946) |
| `message-navigation.spec.mjs` "exact nested reply reveals before slow surrounding traversal and preserves moved focus afterwards" | webkit | 2026-12-29 | timeout in the late ancestry variant (run 52403645373) |
| `message-navigation.spec.mjs` "deleting the selected reply keeps valid thread context and exposes a local unavailable state" | chromium | 2026-12-29 | element not found (runs 52076984696, 52157934643) |
| `inline-threads.spec.mjs` "details in the channel expand in place under its composer" | webkit | 2026-12-29 | `toBe` mismatch (run 52605728566) |
| `relay-refusal.spec.mjs` "a sign-in that ends mid-session is reported once" | webkit | 2026-12-29 | `locator.click` timeout (run 52596492333) |
| `history-loading.spec.mjs` "returning to the top continues history loading on wheel without a button" | webkit | 2026-12-29 | `toBe` mismatch after 46 s (run 52076984696) |

Fixed instead of quarantined: `src/bundled/claude-code/runtime.test.ts` "acts only
on messages from its owner..." now waits for the second Claude process instead of
counting 10 event-loop turns.
