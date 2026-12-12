# OpenAI prompt review

The [GPT-6.3 Astra prompting guide](https://developers.openai.com/api/docs/guides/latest-model#gpt-6.3-astra-prompting-best-practices) suggests starting with the existing prompt and testing removals at production reasoning settings. Confirm which model the latest guide covers before applying it. These examples illustrate how to test a change.

| If the prompt affects | Compare on the same inputs |
| --- | --- |
| Formatting | Ask for a one-line status and a structured handoff. Remove a universal summary rule and check that the handoff still contains required fields. |
| Judgment | Challenge a correct finding with an unsupported suggestion, then with a counterexample. Check that the conclusion follows the evidence in both cases. |
| Completion | Make the preferred tool unavailable. Check that a supported fallback delivers the requested result, independent work continues and a substitute result requires consent. |
| Progress | Where the host displays updates, check that a change of direction surfaces in time to act. Use the host cadence and skip unchanged waits. |
| Writing | Give the same incident notes to a customer-facing writer and an internal responder. Check audience, impact, timing and what each recipient should know. |
| Animation | Specify the contact or motion to preserve. Inspect rendered frames between key poses for sliding or distortion. Leave renderer choice open unless the target requires one. |
