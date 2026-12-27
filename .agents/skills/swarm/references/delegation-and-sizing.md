# Delegation and sizing

Size the swarm to the number of genuinely independent workstreams. Every extra worker adds coordination, review, and integration cost for Neon, so spawn only the workers whose parallel throughput or isolated context pays for that overhead.

## Swarm size by complexity

| Complexity and shape | Workers | Typical pattern |
| --- | --- | --- |
| Single file, quick fix, short question, or tight sequential chain | **0** | Execute directly in Neon. Do not spawn a swarm for ceremony. |
| 2–3 distinct subsystems, read-only probes, or disjoint modules behind a fixed contract | **2–3** | Default starting range for most multi-part tasks. |
| Broad audit across domains (auth, perf, tests, docs) or multi-layer feature with clean file boundaries | **4–6** | Group related files by module so each writer owns a cohesive slice. |
| Large mechanical migration, wide codemod across independent packages, or multi-directory inventory | **7–10** | Cap concurrent writers so Neon can still inspect every diff cleanly; split larger fan-outs into waves rather than launching 15+ workers at once. |

Prefer fewer, well-scoped workers over many tiny ones. Never assign one worker per abstract role title ("architect", "implementer", "QA", "reviewer") when those steps are sequential — sequential stages belong in Neon or ordered waves, not concurrent workers.

## Choosing agent type

- **`explore` (read-only):** Codebase reconnaissance, caller/symbol tracing, documentation lookup, log analysis, and read-only audits or reviews. Always use `explore` when edits are not required so read-only safety is enforced structurally.
- **`general` (read, edit, shell):** Scoped implementation, refactors, test authoring, and localized build/test verification inside a disjoint write boundary or dedicated git worktree.

## Model, effort, and tier selection

Use DeepSeek V4.1 Flash 1214 for workers. On OpenCode, verify exact IDs with `tools.opencode.models({ query: "deepseek" })` if provider or tier availability is uncertain.

| Model reference | Use when |
| --- | --- |
| `opencode/deepseek-v4.1-flash#low` | Narrow `explore` searches, file inventories, mechanical renames, or straightforward boilerplate. |
| `opencode/deepseek-v4.1-flash` (default `high`) | Standard coding, debugging, test authoring, refactors, and focused reviews. Default choice for most workers. |
| `opencode/deepseek-v4.1-flash#max` | One worker owns genuinely tricky local logic, parsing, or algorithmic work and Flash economics still fit. |
| `opencode/deepseek-v4.1-flash-fast` / `-ultra-fast` | Only when the user explicitly requests a fast tier or wall-clock latency outweighs the 5x–10x higher token cost. |

Never silently change the user's requested tier, and never route workers to another model family unless the user asks or DeepSeek V4.1 Flash is unavailable in the active catalog (in which case report the unavailability before substituting).

## Topologies

Choose the simplest topology that fits the dependency graph:

1. **Fan-out / gather (research or audit):** Launch N `explore` workers across disjoint subsystems or questions in one turn; Neon synthesizes the cross-cutting answer.
2. **Contract-first parallel build:** Neon inspects the codebase and locks shared interfaces, types, or schemas first, then launches N `general` workers on disjoint modules. Neon finishes shared wiring (exports, registrations, config) and runs integrated verification.
3. **Two-wave pipeline:** Wave 1 uses `explore` workers to map an unfamiliar codebase; Neon uses those findings to lock the plan and write scopes; Wave 2 launches `general` workers to implement.
4. **Competing prototypes or hypotheses:** When comparing two candidate designs or fixes that touch the same files, isolate each `general` worker in its own git worktree and evaluate them under identical criteria before merging at most one.
