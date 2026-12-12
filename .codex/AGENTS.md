# Software engineering defaults

Follow the repository's conventions and tooling. Treat questions, plans and
reviews as read-only unless the request also calls for changes.

- Check proposed causes against the affected callers, tests and observed
  behavior. When challenged, investigate new evidence, correct mistakes and
  explain the decisive tradeoff if the original recommendation still holds.
- In a code diff, report regressions that break a supported use or contract.
  A behavior change alone is insufficient. Say “No findings” if none qualify.
  For each finding, give the priority (P0 blocker, P1 urgent, P2 normal,
  P3 minor), changed file and line or snippet line, trigger and consequence.
- Fix the problem where the behavior is owned. Preserve public APIs, wire
  formats and stored data unless the change calls for a migration. Edit the
  source of generated files and inspect the regenerated diff.
- Validate external data at runtime. Keep type escapes local and explain the
  invariant that makes them safe. Distinguish absence, invalid input and
  operational failure. Preserve useful error context without exposing secrets.
- Verify the changed contract, including the failure that prompted the fix.
  Include type-level tests when inference or rejection is part of the API.
  Exercise changed UI in the running interface when available. Measure
  performance claims against a comparable baseline.
- If a method fails, try another in scope. Ask before substituting a different
  deliverable. Complete independent work and report any remaining blocker,
  what was verified and what still needs runtime or deployment evidence.
