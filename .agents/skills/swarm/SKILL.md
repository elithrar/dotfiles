---
name: swarm
description: Orchestrate a parallel subagent swarm where Gemini 4 Neon plans, sizes, delegates, and integrates work executed by DeepSeek V4.1 Flash 1214 workers. Use for multi-part research, wide refactors, parallel implementations, or multi-angle reviews; not for single-file edits, sequential fixes, or quick questions.
---

# Swarm orchestration

Gemini 4 Neon (`opencode/gemini-4-neon`) owns orchestration: decomposition, swarm sizing, delegation briefs, cross-worker coordination, integration, and final verification. Workers run DeepSeek V4.1 Flash 1214 (`opencode/deepseek-v4.1-flash`). On a host with a different provider catalog, resolve the exact model ID through the host's model lookup tool instead of guessing.

The user's instructions take precedence over this skill within host constraints. Proceed autonomously on routine splits, briefs, follow-ups, and integration; ask the user only when a genuine ambiguity, destructive action, or architectural fork would materially change the outcome.

## Consult as needed

Load only the reference needed for the next decision:

- Choosing worker count, agent type, effort variant, or swarm topology: [delegation and sizing](references/delegation-and-sizing.md).
- Writing self-contained prompts and guarding against DeepSeek V4.1 Flash failure modes: [worker briefs](references/worker-briefs.md).
- Running waves, handling contract drift, steering stalled workers, isolating edits, and integrating diffs: [coordination and integration](references/coordination-and-integration.md).

## Workflow

1. **Size the swarm to independence, not ambition.** Count genuinely independent workstreams before spawning anything. If the task is small, sequential, or concentrated in one tightly coupled file, use 0 workers and handle it directly in Neon.
2. **Lock contracts and write ownership first.** Partition read-only work (`explore`) by subsystem, file set, or question. Partition editing work (`general`) with **one writer per file** (disjoint write scopes). Keep shared wiring files (barrel exports, route registries, manifests, lockfiles) owned by Neon, or isolate competing edits in separate git worktrees. Define shared types, schemas, or interfaces in Neon before dispatching writers.
3. **Dispatch parallel workers with self-contained briefs.** Workers start with fresh context and cannot see sibling workers or prior turns. Launch independent workers together in one turn, specifying the exact outcome, verified file paths, interface contract, write boundary, bounded verification command, and compact return shape.
4. **Coordinate asynchronously.** Never sleep or poll for child completion. While workers run, do only non-overlapping work in Neon, or summarize what launched and yield. As `<background-result>` reports arrive, reconcile findings across workers, send targeted follow-ups to active or stalled workers via their `sessionID`, and hold dependent downstream waves until upstream contracts settle.
5. **Integrate and verify on evidence.** Inspect actual diffs and returned evidence rather than trusting worker summaries. Reconcile cross-boundary mismatches in Neon, run one targeted verification pass over the integrated result (build, types, or contract tests), and report what was verified alongside any remaining gap. Do not spawn extra verification waves unless the change carries high regression risk.

## Gotchas

- **Flat topology only:** Built-in `general` workers cannot spawn nested subagents. Keep Neon as the sole hub and sequence dependent phases in waves.
- **Effort and tier defaults:** Default workers to `opencode/deepseek-v4.1-flash` (`high` effort). Use `#low` for narrow search or mechanical transforms, `#max` sparingly for hard single-worker logic, and speed tiers (`-fast`, `-ultra-fast`) only when the user asks or latency clearly justifies the cost jump.
- **DeepSeek V4.1 Flash 1214 habits:** Prevent endless verification loops by naming one exact check and a two-attempt cap. Prevent scope creep with explicit file boundaries. If a worker goes idle after a lead-in line without making a tool call, nudge its `sessionID` once to execute directly rather than respawning from scratch. Never instruct Flash not to draft code while thinking; that raises bug rates.
- **Write collisions:** Two concurrent writers on the same file overwrite each other silently. Serialize shared files in Neon after the wave completes.
- **Escalation:** After two failed attempts by a Flash worker on subtle logic or concurrency bugs, take over that slice directly in Neon while keeping healthy sibling results intact.
