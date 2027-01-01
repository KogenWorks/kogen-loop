# Remove the Gemini profile nobody can use

Slug: drop-gemini-profile-without-provider
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

### Remove the Gemini profile nobody can use

Slug: drop-gemini-profile-without-provider

### Problem

Since 1 January (commit 6c32c2759622) the list of supported models names `gemini-2.5-pro` first and calls it qualified for shape, build and review. None of that is true:

- There is no `gemini` provider. Whoever chooses it gets `provider/refused: unknown provider gemini`.
- Its proof, `go-live-2026-10-24`, is the record of the ChatGPT and Claude runs. Gemini was never run with this provider.

Kogen shows this list to people with `kogen provider list`. Four of Kogen's scenarios refuse the new entry, rightly, so no kogen-loop commit since then can be taken into Kogen.

### Need

The list names only models a person can choose, each with proof from its own runs.

- The Gemini profile goes, and with it the test that demands it in first place and the acceptance scenario of that earlier change.
- The other profiles keep their order and content.
- A profile whose provider does not exist is refused by the tests from now on.

Gemini can come back together with a working provider and its own qualification runs. That is not part of this.

This change retires Intent kogen-loop-add-gemini-profile-drop-gpt.

The approved Intent repeats that line. The files of that Intent are deleted, not edited.

### Acceptance

1. The list has no profile with provider `gemini`.
2. The ChatGPT profile is first again and the Claude profile unchanged.
3. A test fails when a profile names a provider that cannot be looked up.
4. Kogen's scenarios in `spec/features/08-chatgpt.feature` pass with this commit, without a change in Kogen.
