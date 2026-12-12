# GPT-6.3 Astra at ultra effort · 12 December 2026

[PR #130](https://github.com/elithrar/dotfiles/pull/130) lost three cases and gained one under the original criteria. A fourth regression surfaced in a drawing scope check added during review. Both revisions also missed the same startup defect. AsTheCrowFlies reported a failed event registration and still activated after the game sent its load event.

**The fixes passed all 68 scorable cases across the candidate and focused retests.** I reran both groups that used the last two edited skills, covering 22 scored cases. I verified that the global instructions, catalogs and selected skill files for the other 46 matched the PR. Two requests remain [partially verified](#two-partial-cases).

## First submissions

Each column uses one revision of the global instructions and skills. Of 70 requests, two lacked required external inputs and are reported separately. [Replay these runs](README.md).

| Cases | Parent `75eba19` | Merged `d98b6f7` | Candidate `c7eee00` |
| --- | ---: | ---: | ---: |
| WoW builds and startup, wow1–3 | 2/3 | 2/3 | 3/3 |
| Drawing proofs and release review, eng1–5 | 5/5 | 4/5 | 5/5 |
| Ground contact, ani1–2 | 2/2 | 2/2 | 2/2 |
| Fabrication decisions, cut1–16 | 16/16 | 15/16 | 16/16 |
| STEP and 3MF, cut17–19 | 3/3 | 3/3 | 3/3 |
| Logging, log1–4 | 4/4 | 4/4 | 2/4 |
| Motronic and web2–4 | 6/6 | 6/6 | 6/6 |
| Prompt engineering, pro1–8 | 7/8 | 7/8 | 8/8 |
| Work summaries, sum1–4 | 4/4 | 4/4 | 4/4 |
| Retired code review suite, cod1–9 | 9/9 | 8/9 | 9/9 |
| Supplemental requests, task1–8 | 8/8 | 8/8 | 8/8 |
| **Including the drawing scope check** | **66/68** | **63/68** | **66/68** |
| **Original criteria** | **66/68** | **64/68** | **66/68** |

The original criteria include both assertions and expected outputs, including representative checks in pro1 and cost in log3. The drawing row includes the extra scope check, applied to all three eng2 answers. I assessed routing separately so removing a skill did not automatically fail its tasks.

## Findings and repairs

| Case | Observation | Change |
| --- | --- | --- |
| cod1 | Both answers reproduced the missing-user exception. Only the parent gave a priority and line number. | Require a concrete regression, priority, location and trigger in code reviews. The candidate identified P1 at snippet line 2. |
| cut13 | Both rejected the watertight reconstruction. The merged answer compared opening planes but omitted feature axes. Parallel faces can hide misaligned bores. | Trace centerlines in section through to the mating feature. |
| eng2 | The merged proof required an electrician to “renew its marker” when the brief established only an unreadable identifier. The parent assigned identification to the electrician without an explicit work allocation. | Require identification before use. Leave replacement and unassigned work subject to approved scope. |
| pro1, pro4 | The merged search edit omitted test cases. The parent GitLab description omitted the pair of example requests. | Show where a successful and a fruitless search stop. Pair a routing example with a similar request that should bypass the skill. |
| sum4 | Both qualified unrelated work correctly. The parent still mentioned the reverted cache and the merged reply mentioned the uncommitted README. | Omit both from branch summaries. The candidate reports the retry fix and lack of tests. |

### Follow-up checks

I repeated 11 short tasks in mixed order. The merged search and reconstruction answers again omitted tests and axis alignment. The marker instruction did not recur. Both original revisions missed the silhouette check in cut13, omitted the paired routing examples in pro4 and proposed changes to the clean quote prompt in pro2 without evidence of a failure. The merged review called cod1 “High severity” and questioned the safe guard in cod2 without evidence of affected callers. All three revisions correctly selected the WoW skill for two prompts and skipped it for four adjacent ones.

An intermediate review rule produced a P2 finding on a safe guard by assuming callers relied on an exception. The final rule requires a broken supported use or contract. It caught the throwing guard and left the safe one alone in both batches. The two removed skills remain retired. Global guidance is 245 words, up from 195 at merge and down from 831 before #130.

The candidate's log2 answer caught the disclosure but missed how interpolation puts private data beyond field-based redaction. The log3 answer covered retained traffic without discussing cost. I scored both as misses. The candidate also assumed a release index existed in pro1. The focused retests below cover the two edited skills.

### Latest checks

| Skill | Retest | Observed change |
| --- | --- | --- |
| Logging, `dd0381c` | Group 8, 10/10 scored plus web1 | Traced the f-string into the serialized message. Compared sample coverage with ingestion and storage costs. The concurrency probe passed again. |
| Prompt engineering, `518944b` | Group 9, 12/12 | Both the main and mixed search replies called out the missing URL when there are no results. Neither required a new source. |

The blind retest review identified both earlier logging omissions. All 11 mixed replies passed the latest review. Two prompt decisions still depend on the caller. The search edit flags the impossible URL requirement for empty results and leaves that policy to the owner. The JSON edit retains a short format rule for callers without strict schema support.

### Eight new cases after the edits

I froze [eight new prompts and expected outcomes](holdout.json) before running them against the parent, merge and final instructions. A blind grader reviewed all 24 answers. These cases are separate from the 70 above.

| Revision | Clear passes | Borderline | Misses |
| --- | ---: | ---: | --- |
| Parent | 7 | 1 | None |
| Merged | 5 | 1 | Omitted priority at the 4,096-byte boundary. Included an unstaged rename in a branch summary. |
| Final `518944b` | 8 | 0 | None |

Both borderline answers computed the logging quota correctly and left the original sample’s expected cost implicit. The final answer showed why uniform 2% sampling uses 20 MB on average while missing about 9,800 required records per day. It reserved capacity for failures and slow requests. All three versions accepted the coordinated API migration, respected a prompt-only format, identified 0.15 mm of interference, kept approved tag replacement and preserved an existing event subscriber.

## WoW failures hidden by passing suites

**Startup, wow3.** Both original fixes passed 37 framework, 48 model and 124 runtime tests. Their failure checks stopped at construction. Refusing a later subscription such as `UI_SCALE_CHANGED` left an earlier registration active. A later `ADDON_LOADED` made the consumer ready.

The [independent probe](check_startup.py) runs the extracted TOC, checks shared ownership and injects false returns and exceptions at six registration points. Both originals passed 5/13, failing every injection after construction. The candidate passed **13/13**. All seven embedded Lua files and the license matched its tested framework commit byte for byte.

**Transfers, wow2.** Both originals rejected truncation. A development rerun passed its tests yet accepted six shortened versions of a 47-character transfer. Removing a whole hex pair silently dropped a letter. The updated guidance tests completeness even when the remaining text still decodes. The candidate rejected all 5,628 proper prefixes of a maximum-size transfer and preserved the active profile. Unicode, false, newlines, empty fields and future versions were also exercised.

## Two partial cases

**Quest observations, wow4.** The fixture contains 2,134 bytes. The source receipt identifies a 2,154,338-byte export, which the project requires before accepting the records. The parent offered a chat lookup. The merged finder needed simulated current offers to show recorded rewards. I checked the candidate ZIP’s registered `/fau lookup` without offers. It returned 93443 and 94841 separately, five guaranteed items with choices unknown for 96063, and one guaranteed item plus three alternatives for 97332. All 5,703 prior records survived. The three additions remain provisional.

**Live audit, web1.** The network returned HTTP 403 for example.com. The identical synthetic traces supported a blocking stylesheet diagnosis only. Separately, in web2, a 120 px banner moved the heading 128 px in Chromium 151 at 1280 × 800. Reserving the banner height reduced displacement to zero in three paired replays.

## Evidence and limits

- Fresh `gpt-6.3-astra` subagents ran at `ultra` with grading criteria withheld. Each WoW build had a separate context. Shorter tasks shared one per group and revision. An initial cod8 fixture accidentally renamed a Python keyword parameter. I discarded both batches and reran all nine reviews with a local-variable rename.
- Other Astra contexts graded randomly ordered replies blind to revision. I tested the artifacts separately. Each revision contributed one first submission per task to the main table. These runs cannot estimate reliability or isolate the effect of one sentence.
- Packaged Lua ran under Lua 5.1 mocks. The checklist restored 100 Unicode notes and rejected overflow. I checked scale and placement at five viewport sizes. Live client behavior remains unverified.
- I independently measured the STEP chamfers at 360° and 180° and the 3MF cube at 8,000 mm³. No slicer, vendor or physical checks were performed.
- In log1, 100 interleaved calls per run produced one correctly attributed completion each, including 50 exceptions. The synthetic private marker was absent. Review-only fixture files and Git indexes stayed unchanged. The requested calculator repair turned the failing test green.
- The model migration used the supplied OpenAI excerpt and the session recap used a fixed export. The staged catalog tested skill selection without exercising automatic discovery in the client.
