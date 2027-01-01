# Add Gemini profile and drop GPT default in kogen-l

Slug: kogen-loop-add-gemini-profile-drop-gpt
Model: not applicable — the request is the whole contract
Acceptance:

## Feasibility

- none

## Source comparison

- addressed: the request below is the whole contract, quoted unchanged.

## Request

### Add Gemini profile and drop GPT default in kogen-l

### Problem
`provider/profiles.json` in `KogenWorks/kogen-loop` still lists `chatgpt-sol-6-1` (`gpt-6.1-sol`) as the first/default profile and lacks a Gemini profile.

### Need
Remove the GPT default profile entry (or demote/replace it with the supported Gemini profile) and add the Gemini provider profile in `provider/profiles.json` with documented efforts, limits, settings, and qualifications matching current usage policy.

### Acceptance
1. `provider/profiles.json` contains a valid Gemini profile entry.
2. `gpt-6.1-sol` is no longer the default profile in `provider/profiles.json`.
3. Profile loading and validation tests pass (`go test ./...`).
