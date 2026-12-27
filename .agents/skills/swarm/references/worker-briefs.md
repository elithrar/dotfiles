# Worker briefs

Each subagent starts with a fresh context window: it has no access to parent conversation history, user side-remarks, or sibling workers. A crisp brief prevents wasted reconnaissance, wrong assumptions, and merge conflicts.

## Brief structure

Include only the sections the task needs, written in plain, well-spaced language (briefs may be read by a human reviewing the session):

1. **Outcome:** One sentence stating the exact deliverable or question to answer.
2. **Verified context:** Known file paths, symbols, types, schemas, or conventions Neon already confirmed. Do not force five workers to rediscover the same repository layout.
3. **Scope boundary:** Exact files or directories this worker may edit — or an explicit read-only instruction. Name any adjacent files owned by Neon or sibling workers so the worker does not touch them.
4. **Constraints and non-goals:** Compatibility rules, conventions to preserve, and refactors or cleanup explicitly out of scope.
5. **Bounded finish check:** One concrete verification command to run once after editing (or explicit instruction to skip verification because Neon will run the integrated suite), with a cap of at most two repair attempts before reporting a blocker.
6. **Return format:** Concise summary covering changed files (or inspected locations), command results or cited evidence, and any assumption, blocker, or cross-boundary finding Neon must know.

## Tuning for DeepSeek V4.1 Flash 1214

- **Bound verification explicitly.** DeepSeek V4.1 Flash can loop on repeated test or lint re-runs after a fix is already complete. Name the exact finish command, run it once after edits, allow at most two fix iterations on failure, and stop.
- **Lock write scope tightly.** Flash can be over-eager with adjacent cleanup, extra logging, or speculative refactors. State that every changed line must trace directly to the assigned task.
- **Require direct action without preamble.** Tell the worker to invoke tools directly instead of ending a turn with a lead-in line like "Next I will inspect X:".
- **Do not forbid code drafting during reasoning.** Avoid instructions telling DeepSeek not to write or sketch code while thinking; empirical evaluations show that degrades coding accuracy significantly.
- **Keep briefs outcome-first.** Omit generic coding platitudes or long persona preambles; spend tokens on exact contracts, edge cases, and paths.

## Worked examples

<example name="read-only-explore-brief">
Goal: Map all call sites and retry behavior for the webhook delivery queue so Neon can design an idempotency key migration.

Scope: Read-only. Focus on `src/webhooks/` and `src/queue/delivery.ts`. Do not edit files.

Questions to answer:
1. Where are delivery jobs enqueued, retried, and marked terminal?
2. Which fields uniquely identify a logical delivery today, and are they persisted in SQL or only in queue payloads?
3. Are there background sweeps or dead-letter replays outside `src/webhooks/`?

Return a concise bullet list with `path:line` citations, observed gaps, and any files outside `src/webhooks/` that touch delivery state. Execute tool calls directly without stopping on lead-in text.
</example>

<example name="scoped-general-brief">
Goal: Implement `validateWebhookSignature` and its unit tests using the locked interface below.

Contract (owned by Neon, already defined in `src/webhooks/types.ts`):
```ts
export interface SignatureCheck {
  valid: boolean;
  reason?: "missing-header" | "expired" | "mismatch";
}
export function validateWebhookSignature(
  rawBody: Uint8Array,
  header: string | null,
  secret: string,
  nowSec?: number,
): SignatureCheck;
```

Write boundary:
- You may edit only `src/webhooks/signature.ts` and `tests/webhooks/signature.test.ts`.
- Do not modify `src/webhooks/types.ts`, `src/webhooks/index.ts`, or `package.json` (owned by Neon).

Constraints:
- Use constant-time comparison via `crypto.timingSafeEqual` and reject timestamps older than 300 seconds.
- Preserve existing TypeScript strictness and naming conventions. No unrelated cleanup or debug logs.

Verification:
- Run `npm test -- tests/webhooks/signature.test.ts` once after editing.
- If it fails, fix and re-run at most twice, then stop and report the exact failure.

Return: changed files, test command output summary, and any contract mismatch or edge case found.
</example>
