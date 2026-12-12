---
name: prompt-engineer
description: Audit or revise LLM prompts, agent instructions and tool descriptions for specific behavior failures such as over-searching, premature stops or format drift. Excludes ordinary prose editing.
---

# Prompt changes

Start with the existing prompt and a task where it falls short. Identify the observable failure, what success looks like and what must stay unchanged. Preserve the requested model, caller contracts and authority boundaries. For an audit alone, report only supported findings. When edits are requested, update the artifact.

## Choose the smallest effective change

- Remove a broad style, process or reporting rule when it competes with the requested result. Keep conventions the product or its users rely on.
- For tool loops, define the evidence that settles the question. For early stops, distinguish a failed method from a blocked outcome. Preserve authorization already given and require agreement before changing the deliverable.
- Separate retrieved data from instructions. Test a document containing a conflicting directive alongside an ordinary document.
- For strict machine output, prefer a supported schema. Keep field semantics in the prompt and check malformed inputs and boundary values. Identify changes needed in the caller when editing prose alone cannot enforce the contract.
- For skill routing, test a real trigger and a similar request that should bypass it. Use host authoring guidance or the [Agent Skills specification](https://agentskills.io/specification) for packaging.

For model-specific advice, check current vendor documentation. See [OpenAI guidance](references/openai.md) or [Anthropic's prompt guide](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview) as applicable. If unavailable, identify what could only be inferred.

## Compare behavior

Change one instruction at a time when isolating a failure. Compare the same task and a previously successful case before and after, holding model, reasoning effort, tools, permissions and inputs constant. Check the output and any side effects against the original criteria. Keep the simplest version that meets them. Report untested behavior separately from observed results.
