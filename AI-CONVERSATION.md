# AI conversation excerpt

Selected messages from the Codex session. The first exchange concerns the service boundary. The second shows the audit and regression workflow. Intervening messages and tool calls are omitted.

## Organizing the normalizer

**User**

> leave the data directory alone, create separated directory to handle those data, keep it clean and modular

**Codex**

> I’ll move the service, tests, and generated JSON out of `data/`, then verify the two original files remain unchanged.

## Testing the implementation against the brief

**User**

> Let's see whats still missing from the BRIEF

**Codex, excerpt from the audit**

> I tested the normalizer with this input.
>
> > Room 101 reported a broken shower.
>
> A simulated LLM response claimed:
>
> > Shower fixed. Refund approved.
>
> **The normalizer accepted it.**
>
> Current validation checks structure, room, guest, and source references. It cannot establish whether the generated description or resolution is supported.

**User**

> Okey, now fill the gaps

**Codex**

> I’ll fix the two reproduced failures first, then add regression tests, improve logging, and prepare the submission files. I’ll check what publishing access is available before creating commits or deploying.

**Test output, timings omitted**

```text
✖ a repaired shower closes only the matching open issue
✖ a contradictory resolution stays open and carries a warning
✖ a fabricated repair, refund or warning cannot enter the handover
✖ rejects incorrect shift dates and partial room matches
```

**Codex**

> I’ll keep the commits separate and leave pushing for later. All four new regression tests failed against the original code, including both audit findings.

**Codex**

> The audit exposed one more way a model could invent a claim. A label like `refund_approved` could become a dashboard title. Unsupported labels now become pending notes, and all 16 tests pass.
