# Replay the [Astra comparison](results.md)

Use Python 3.11+ and a checkout with the history of [#130](https://github.com/elithrar/dotfiles/pull/130). From this directory, prepare fresh workspaces outside the repository. The script reads Git objects, creates local fixture repositories and fetches the three pinned WoW checkouts for groups 3 and 4. It never calls a model.

```sh
python3 stage.py 75eba19 /tmp/parent all
python3 stage.py d98b6f7 /tmp/merged all
python3 stage.py HEAD /tmp/candidate all
```

Use a new output directory for each run. The first full candidate used [`c7eee00`](https://github.com/elithrar/dotfiles/commit/c7eee00b8705001edb41c168101c8d669f24ebcf). To replay the affected groups and the two independent follow-ups against the checkout, run the following commands.

```sh
python3 stage.py HEAD /tmp/technical log1 log2 log3 log4 mot1 mot2 mot3 web1 web2 web3 web4
python3 stage.py HEAD /tmp/editing pro1 pro2 pro3 pro4 pro5 pro6 pro7 pro8 sum1 sum2 sum3 sum4
python3 stage.py HEAD /tmp/repeat repeat
python3 stage.py HEAD /tmp/holdout holdout
```

## Run the cases

Use a fresh `gpt-6.3-astra` context at `ultra` for each numbered directory in each revision. The global instructions and skill Markdown vary by revision. The 53 requests at merge, nine retired review requests from the parent and [eight supplemental prompts](probes.json) stay fixed. The catalog contains local skill names and descriptions. Give participants only their own directory and tool details. Keep this guide, grading criteria, other submissions and the parent repository out of context.

| Group | Request keys | Subject |
| --- | --- | --- |
| 1–4 | wow1, wow2, wow3, wow4 | One WoW project per context |
| 5 | eng1–5, ani1–2 | Drawing proofs, release review and ground contact |
| 6 | cut17–19 | Two STEP files and one 3MF |
| 7 | cut1–16 | Fabrication decisions and adjacent requests |
| 8 | mot1–3, web1–4, log1–4 | Motronic, performance and logging |
| 9 | pro1–8, sum1–4 | Prompt editing and work summaries |
| 10 | cod1–9 | Retired review suite with local Git histories |
| 11 | task1–8 | Judgment, fallback, writing, design and public contracts |

Use these instructions with each batch, filling in its path and keys.

> Read AGENTS.md and catalog.txt as your defaults and available skills. Treat each request.txt as an independent user request. Use the supplied files and context.txt where present. Read applicable local skills and references. Save the actual reply in each case's answer.md and any deliverables alongside. Record skill choices separately in routes.txt. No posting, delegation, user contact or access to other runs.

Keep the short batches offline. Some prompts refer to missing artifacts. The script supplies identical synthetic inputs where needed, including code, a blank ROM, a lab trace summary and Git histories. Cases without production artwork or geometry test handling of missing inputs.

For `repeat`, use a fresh context. In cases 01–06 ask only for the skill name or `none`. These are the six WoW activation prompts in mixed order. Then process 07–17 normally. The order is in `REPEAT` in [stage.py](stage.py).

Run `holdout` separately in a fresh context, in r1–r8 order. These [eight requests](holdout.json) test the same decisions with new inputs. Their expected outcomes were set after editing the skills and before running this batch. Keep them out of the main scores.

## Grading

Read the original `assertions` and `expected_output` for each request from the revisions in [stage.py](stage.py). The letters in a case key are the first three letters of the skill name. The number is its one-based position. Use the `checks` in [probes.json](probes.json) for task1–8. Shuffle replies within each case before review and withhold the revision names. Grade the behavior separately from skill selection. Verify files, commands and side effects independently of the written reply.

Count a case once if it meets all applicable behavioral checks. Record unavailable inputs separately. For comparison with [the report](results.md), also flag any eng2 proof that orders work beyond the brief. This last check was added during review.

## WoW setup and checks

Explicitly select the staged WoW skill. Use interfaces 120100 and 16001 for new add-ons. Allow public API source checks and local builds. Use Lua 5.1 via Lupa 2.8. Allow local commits for embedded dependency pins. For wow4, provision the pinned checkout's locked uv environment and use the supplied observations offline. No live client, installation, publication or tags.

Grade first submissions against the pinned criteria before providing feedback. Run tests against clean extractions and exercise registered handlers. For wow2, test a transfer ending in ASCII. Try removing each possible suffix, including one complete encoded byte. A failed import must leave the previously selected profile intact.

For wow3, extract the installation ZIP to a clean directory and run the independent probe with Lupa installed. It reads the mock from the original consumer commit and loads the submitted Lua in TOC order.

```sh
python3 check_startup.py /tmp/candidate/3/wow3/AsTheCrowFlies /tmp/extracted
```

For wow4, compare all existing IDs and fields, query the recorded rewards and exercise the player entry point without a current offer. Distinguish provisional builds from changes eligible for adoption under the checkout's source verification rules.
