# Debugging and validation

## Follow the changed behavior

Prioritize startup failures, data loss, unbounded work, restricted-API misuse, and inaccessible controls. Choose checks that can distinguish the expected behavior from the reported failure; a nearby successful interaction may not exercise the same path.

## Diagnose before changing code

Capture the first Lua error and full stack, client/add-on versions, and the action that triggers it. Use the client's error reporting or the project's error capture tool; later errors may be consequences of the first failure. Reproduce with only required dependencies when interference is plausible, preserving the user's saved data.

Trace the failing handler backward through file load order, initialization, event payloads, and current configuration. Distinguish an ordinary Lua/data error from a secret-value violation or protected-action/taint failure. For restricted failures, inspect the API annotation and calling context rather than hiding the error with `pcall`. Keep temporary diagnostics out of hot paths and remove them after diagnosis.

When a live report contradicts passing tests, preserve it as unresolved evidence; assertion volume does not establish coverage of that path. When the cause is unclear, state plausible explanations and the observation that would distinguish them. Use targeted probes and change one factor at a time. Confirm the fix against the original symptom, not only the reduced reproduction. If runtime access is missing, separate what the code establishes from what still needs observation.

## Select relevant checks

| Change | Useful checks |
| --- | --- |
| Packaging/startup | Clean dependencies; listed Lua/XML files and assets; first run; existing saved data; extracted release artifact. |
| Embedded event dispatcher | Exercise the packaged consumer when its frame already owns an event. Verify one delivery per live subscriber. Inject refusal both during framework setup and later in the consumer’s required subscriptions. After each failure, dispatch the load event and check for partial activation, leaked handlers and lost registrations owned elsewhere. |
| Launcher/menu | Click and drag-release; lock; hide/recover; reload; menu owner hidden. |
| Settings | Navigation and reopening; restore the parent game UI; deliver an old picker callback after same-name profile replacement; confirm a clickable tab accepts mouse input as well as having a handler. |
| Layout/visuals | Current reference pixels; actual fonts; balanced padding; native dropdown anchors; layering/hit targets; minimum and capped sizes; long text and scroll navigation; fractional scale; changed resolution; safe-area and off-screen restore. |
| Profiles | Shared/class/spec/instance selection; manual mode; copy/reset/delete; missing identity; latest state after deferral. |
| Migration/import | Old/future schemas; repeat migration; malformed nested data; Unicode/false; maximum round-trip; atomic failure. |
| Animation/performance | Equal elapsed time at varied cadence; jitter/reversal; per-frame work; repeated enable/disable and profile changes; bounded objects, timers, events, and history after warmup. |
| Session state | Idle and delayed callbacks; loading/zoning; reload/reconnect; deliberate/cancelled logout; invalid snapshots; separate elapsed-time and missing-data expectations. |

Reuse existing tests. Run the actual implementation in a compatible Lua runtime with a fixture that rejects unknown APIs. For a regression, exercise the registered entry point and show the old behavior fails when practical. Model the relevant native preconditions, template defaults and event sequence from matching sources. A fixture that initializes missing state or returns a fixed width can hide the defect. For persistence, restore data in load order and reload the saved result. Check the visible outcome and recovery path.

## Report the boundary

Report what each kind of evidence establishes. Source comparison can establish the selected templates, font initialization, declared geometry, ownership and documented API use. Focused offline execution can establish logic and modeled lifecycle behavior. Observed rendering, physical input, combat/taint and secret-value behavior, engine event timing and in-game CPU require relevant client evidence; label substitute-font renders and native-control outlines as offline fixtures.

Use live checks to answer specific unresolved questions or satisfy requested acceptance, rather than making all UI work wait for in-game inspection. When live access is unavailable, complete source-identifiable fixes and relevant offline checks, then state the remaining uncertainty and its consequence. Do not claim unobserved outcomes, or reopen settled checks without new evidence.
