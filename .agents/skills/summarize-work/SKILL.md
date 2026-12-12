---
name: summarize-work
description: Reconstruct work from OpenCode sessions across projects or time ranges, or format output for the OpenCode /summarize-work command.
---

# OpenCode work summaries

Use the current conversation and git state when sufficient. For earlier sessions missing from the supplied evidence, follow [history retrieval](references/api.md). Default to the current project and use the user's timezone. Include short sessions with material outcomes.

Check session claims against diffs, commits and test results. Resolve the actual base and merge base for branch comparisons. Keep uncommitted edits separate from branch commits. Report gaps in coverage and distinguish planned, implemented, verified and merged work.

## Output for /summarize-work

Return paste-ready text. Follow an explicit format when supplied.

- **Default commit message** — Use the repository's subject style. Explain why in the body when the subject alone leaves the change unclear.
- **pr or --pr** — Explain the problem and user-visible result to reviewers. Include relevant verification and remaining risks.
- **branch or --branch** — Group the net changes since the merge base by outcome. Omit work reverted on the branch.
- **Time or project recap** — Group outcomes by project and identify unfinished work that affects the next step.

Keep private transcript details, internal deliberations and secrets out of the result.
