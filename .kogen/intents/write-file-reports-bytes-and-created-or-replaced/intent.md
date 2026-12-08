# Report what write_file did instead of a bare ok

Slug: write-file-reports-bytes-and-created-or-replaced
Model: not applicable — the change is a pure function of one call: whether the destination existed and the length of the content; it keeps no state between calls
Acceptance:
- .kogen/intents/write-file-reports-bytes-and-created-or-replaced/acceptance.feature
- features/steps/write-file-reports-bytes-and-created-or-replaced__steps.js
- features/steps/write-file-reports-bytes-and-created-or-replaced__driver/main.go

The `write_file` handler (`Tools.writeFile` in `tools/tools.go`) answers every successful call with the single word `ok`, so the model cannot tell whether the file was created or replaced, or how much was stored, and spends a turn on `read_file` to check. The success text now names the path exactly as the model gave it, says whether the file was created or replaced, and states the number of bytes written. A failed or refused write keeps its existing text and error kind unchanged, and wording about creation, replacement or byte counts is not added to it.

Nothing else changes: `replace_text` still answers `ok`, the tool definition text in `tools/defs.go` is not changed, and the bytes written to disk and the error kinds are as before. The existing tests that expect the exact text `ok` from a successful `write_file` are updated to the new text (they are tests of the changed behavior).

## Decisions
- The success text of `write_file` is `ok: created <path> (<n> bytes)` for a destination that did not exist and `ok: replaced <path> (<n> bytes)` for one that did, where `<path>` is the `path` argument exactly as given (not resolved or cleaned) and `<n>` is the length in bytes of the `content` argument as written to disk. The contract is: the text contains the path as given, `<n> bytes`, and the word `created` or `replaced` (never both); the leading `ok:` and the parentheses are the Shaper's wording. (evidence: tools/tools.go) (assumption: the exact sentence is the Shaper's choice; only the path, `N bytes` and `created`/`replaced` are contractual) (source: request)
- A destination that exists before the call (a regular file, also one reached through a link or hard link) is `replaced`; one that does not exist (including a dangling link whose target is then created) is `created`. Existence is observed before the write, after the missing folders are made. (evidence: tools/tools.go) (assumption: the request does not say how links count; the destination the write ends up replacing decides) (source: request)
- Empty content is a valid write: the empty file is created and the text states `0 bytes` and `created`; the count is never omitted, and `bytes` is used for every count, including 1. (evidence: tools/tools_extra_test.go) (source: request)
- Failed and refused writes keep their existing text and error kind (`error: <path>: <reason>`, `refused: <path> is part of the approved acceptance baseline`) and never contain the new wording; a protected file stays unchanged. (evidence: tools/tools.go; tools/protected_write_test.go) (source: request)
- The new text is a constant format, not a setting; no option, flag or environment variable is added. (source: request)
- write_file success text is `ok: created <path> (<n> bytes)` or `ok: replaced <path> (<n> bytes)`, path as given, n = byte length of content; contract is path, `N bytes` and created/replaced only (decision: D1, round 1) (constraint: failed and refused writes keep existing text and kind) (constraint: count never omitted, including 0) (constraint: replace_text keeps ok) (evidence: tools/tools.go; tools/tools_extra_test.go) (assumption: exact sentence is the Shaper's choice; link handling (existing destination via link counts as replaced, dangling link as created) is not stated by the request) (source: request)

## Source comparison
- Addressed: a new path with `hello\n` reports the path, `6 bytes` and `created` (scenario `A write_file call for a path that does not exist yet, ...`).
- Addressed: an existing file overwritten with 3 bytes reports the path, `3 bytes` and `replaced`, differing from the creation text (scenario `Calling write_file on a path that already holds a file, ...`).
- Addressed: empty content to a new path reports `0 bytes` and `created`, and the empty file exists (scenario `Writing empty content to a new path ...`).
- Addressed: a protected path is refused with `refused:` text, without `created` or `replaced`, file unchanged (scenario `A write_file call for a path in the protected acceptance baseline list ...`).
- Superseded: the bare text `ok` of a successful `write_file`, and the existing tests that assert it: `tools/tools_extra_test.go`, `tools/protected_write_test.go`, `contract/tools_test.go`, `conformance/loop_correct_test.go` (update each to the new text; do not remove them).
- Omitted by the request: `replace_text` success text, the tool definition text, a configurable format.

## Tests
- A successful write to a new path states the path, `6 bytes` and `created`; an overwrite states the path, `3 bytes` and `replaced`; empty content states `0 bytes` and `created`: the Go tests of `write_file` in `tools` (`TestWriteFileCreatesFoldersAndReplacesContent`, `TestProtectedWriteDestinations`, `TestProtectedWriteCreatesMissingRoot`) and the `contract` and `conformance` tests that expected `ok`, updated to the new text, plus the acceptance scenarios for the first three (integration)
- A protected path is refused with `refused:` text without `created` or `replaced`, file unchanged: the acceptance scenario for it and the existing `TestWriteFileRefusesProtectedPathsHoweverTheyAreSpelled` (existing)

## Feasibility
- none
