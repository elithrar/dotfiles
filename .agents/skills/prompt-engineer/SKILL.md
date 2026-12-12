---
name: prompt-engineer
description: Audit or revise LLM prompts, agent instructions and tool descriptions for specific behavior failures such as over-searching, premature stops or format drift. Excludes ordinary prose editing.
---

# Prompt changes

Start with the existing prompt and a task where it falls short. Identify the observable failure, what success looks like and what must stay unchanged. Preserve the requested model, caller contracts and authority boundaries. For an audit alone, report only supported findings. When edits are requested, update the artifact.

## Choose the smallest effective change

- Remove a broad style, process or reporting rule when it competes with the requested result. Keep conventions the product or its users rely on.
- For search loops, show where the revised agent stops on a direct hit and on an unresolved question. If an empty result makes a required output impossible, flag the conflict. Never assume an unprovided fallback source or tool exists.
- For early stops, distinguish a failed method from a blocked outcome. Preserve authorization already given and require agreement before changing the deliverable.
- Separate retrieved data from instructions. Test a document containing a conflicting directive alongside an ordinary document.
- For strict machine output, prefer a supported schema. Keep field semantics in the prompt and check malformed inputs and boundary values. Identify changes needed in the caller when editing prose alone cannot enforce the contract.
- For skill routing, accompany the description with two example requests. Show which should activate the skill and why the similar request should bypass it. Use host authoring guidance or the [Agent Skills specification](https://agentskills.io/specification) for packaging.

For model-specific advice, check current vendor documentation. See [OpenAI guidance](references/openai.md) or [Anthropic's prompt guide](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview) as applicable. If unavailable, identify what could only be inferred.

## Compare behavior

Change one instruction at a time when isolating a failure. Compare the failing task and a previously successful case with the same model, reasoning effort, tools, permissions and inputs. Check outputs and side effects against the original criteria. Keep the simplest version that meets them.

Unless the user explicitly requests prompt text alone, include the checks separately from the edit. Give an input and the expected behavior for each unrun check. Distinguish these proposals from observed results.
