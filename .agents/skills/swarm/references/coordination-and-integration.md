# Coordination and integration

Neon is the single source of truth across the swarm. Workers cannot talk to each other directly, so Neon carries shared contracts, relays mid-flight updates, prevents file collisions, and owns final integration.

## Asynchronous execution loop

1. **Launch in one batch.** Invoke all independent workers for the current wave in parallel. Record each worker's `sessionID`, assigned scope, and expected output.
2. **Do not wait synchronously.** Never sleep, loop, or poll for status. While the wave runs, perform only non-overlapping work in Neon (such as drafting shared wiring or inspecting unrelated contracts), or send the user a brief status line listing the launched workers and their scopes and end the turn.
3. **Process `<background-result>` arrivals.** As each worker finishes, review its report immediately against its assigned scope and the shared contract. Hold dependent downstream waves until all upstream dependencies settle.
4. **Update the user at milestones.** Share concise updates when a wave launches, when a material finding changes the plan, or when integration finishes. Skip routine commentary while nothing has changed.

## Cross-worker coordination

- **Own shared glue in Neon.** Never split barrel exports (`index.ts`), router registrations, DI containers, schemas, manifests, or lockfiles across concurrent writers. Let workers build self-contained slices; wire them together in Neon once the wave completes.
- **Propagate contract changes mid-flight.** If Worker A finishes early and reveals a type, schema, or assumption change that invalidates Worker B's brief, immediately send a concise follow-up to Worker B's `sessionID` with the updated contract (in OpenCode, a follow-up to a running child joins its active run).
- **Isolate overlapping writes with git worktrees.** When two workers legitimately need to edit overlapping files (competing approaches, alternative fixes, or parallel refactors touching shared builds), create isolated worktrees with `tools.opencode.worktree_create` and pass each worker its dedicated directory. Compare the worktree diffs in Neon, bring only the selected change into the target branch, and remove disposable worktrees afterward.

## Handling worker failures and stalls

| Failure mode | Response in Neon |
| --- | --- |
| **Premature idle ("stops at a colon")** — worker writes a lead-in sentence without calling a tool | Send one short follow-up to the same `sessionID`: `"Continue and run the next tool call directly; complete the assigned deliverable before stopping."` Do not respawn from scratch. |
| **Looping or over-verifying** — worker repeats checks or wanders off-brief | Send a corrective follow-up to `sessionID` with the exact remaining step and stop condition, or stop it with `tools.opencode.session.interrupt` and finish the small remainder in Neon. |
| **Scope drift** — worker edited outside its assigned files or added unrequested refactors | Inspect `git diff`, discard or revert out-of-scope hunks in Neon, and keep only the lines tied to the task. |
| **Partial wave failure** — one worker fails while siblings succeed | Preserve valid sibling outputs. Diagnose the failed slice and either fix it directly in Neon (if small) or dispatch one narrowed retry. |
| **Repeated failure on hard logic** — Flash fails twice on a subtle race, type puzzle, or architectural knot | Escalate to Neon directly. Do not burn extra rounds retrying the same hard problem on Flash. |

## Evidence-based integration and handoff

Never declare a swarm task done from worker summaries alone.

1. **Inspect the real workspace state.** Check `git status` and `git diff` across all modified files. Verify that every worker stayed inside its write scope and left no stray artifacts or conflicting edits.
2. **Reconcile boundaries in Neon.** Wire shared entry points, align naming/types across worker modules, and remove duplicate helpers introduced independently by siblings.
3. **Run one integrated verification pass.** Execute the relevant typecheck, build, or test suite covering the combined change and cross-module contracts. Avoid spawning an extra verification swarm by default; add a single read-only `explore` review worker only for high-risk or security-sensitive diffs, supplying raw diff/context without suggesting findings.
4. **Report cleanly to the user.** State the completed outcome, concrete changes or findings, verification commands run with observed results, and any unverified gap or blocker. Keep internal worker session IDs and coordination chatter out of the final response unless the user asked for a trace.
