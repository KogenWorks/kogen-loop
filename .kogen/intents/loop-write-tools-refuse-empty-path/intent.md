# Refuse an empty path in write_file and

Slug: loop-write-tools-refuse-empty-path
Model: not applicable — the change is a pure function of one call's path argument; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-write-tools-refuse-empty-path/acceptance.feature
- features/steps/loop-write-tools-refuse-empty-path__steps.js
- features/steps/loop-write-tools-refuse-empty-path__driver/main.go

The `write_file` and `replace_text` tools (`Tools.writeFile` and `Tools.replaceText` in `tools/tools.go`) both resolve their `path` through the shared `Tools.writeDestination` helper without checking for an empty string, so an empty `path` resolves to the workspace root and comes back as a file-system failure with a blank name before the colon. An empty `path` string is now refused up front by both tools, before any folder is created, any file is read or any byte is written, with the text `error: path is empty; give the file to write` and the error kind `file_error` (`api.ToolErrorFile`), the kind both tools already use for failed file operations. Only the exact zero-length string is refused: a path of a single space is a real file name, and a path with a folder part (`notes/a.txt`) still creates the folder and the file. A `path` argument that is absent or not a string keeps its existing malformed-argument refusal from `badArg`. No setting is added and the tool definition text is not changed. This replaces the old result for an empty path; every other path result is unchanged.

Build: in `Tools.writeDestination`, as its first statement and before `resolveWrite`, return the refusal `failed(api.ToolErrorFile, "error: path is empty; give the file to write")` when `path == ""` (so both tools share it and cannot drift). Create `tools/write_empty_path_test.go` (helpers `write` and `newTools` of `tools/helper_test.go`, calls through `RunClassified`) covering the four acceptance scenarios, including that the workspace listing is unchanged after each refusal. The replay `TestToolsMatchTheElixirResults` in `tools/tools_test.go` already overrides the recorded call `write_file {"path":"","content":"x"}` to expect `error:  is a folder; choose a file path inside it`; change that one expected text to `error: path is empty; give the file to write` and leave `tools/testdata/tools_golden.json` and every other expectation unchanged. In `docs/contract/loop-v1.md` state the empty-`path` refusal of `write_file` and `replace_text` (text, `file_error`, before anything is created, read or written, whitespace not trimmed) in the "Atomic `write_file`" section and next to the `replace_text` description.

## Decisions
- An empty `path` string of `write_file` and of `replace_text` is refused with the exact text `error: path is empty; give the file to write`, before any directory is created, any file is read or any byte is written. (constraint: the result of an empty path is never a file-system failure with a blank name) (evidence: tools/tools.go) (source: request)
- The refusal carries the error kind `file_error` (`api.ToolErrorFile`) and no malformed class, the class the tools already use for failed file operations. (decision: D2, round 1) (constraint: the refusal has error kind file_error) (evidence: tools/tools.go; api/api.go) (source: request)
- Only the exact empty string is refused: no whitespace trimming, so a path of one space is a file name and gets an ordinary result, and a path with a folder part still creates its folders. (decision: D3, round 1) (constraint: a path of a single space never gives `path is empty`) (evidence: tools/tools.go) (source: request)
- A `path` that is absent or not a string keeps the existing `badArg` malformed-argument refusal; the empty-path check runs only on a string path. (decision: D4, round 1) (constraint: the malformed-argument refusals of path are unchanged) (evidence: tools/tools.go) (source: request)
- The check lives in the shared `writeDestination` helper so both tools refuse alike; when a call has an empty path and also a bad `content`, `old_text` or `new_text` argument, the existing argument refusal still comes first because those are checked before the helper is called. (decision: D5, round 1) (evidence: tools/tools.go) (assumption: the request does not say which refusal wins when an empty path is combined with a malformed other argument; the existing argument checks keep precedence) (source: request)
- The golden replay override for `write_file {"path":"","content":"x"}` in `tools/tools_test.go` is changed to the new text while `tools/testdata/tools_golden.json` stays unchanged, because the replay would otherwise fail on the new behavior. (decision: D6, round 1) (evidence: tools/tools_test.go; tools/testdata/tools_golden.json) (source: request)
- `docs/contract/loop-v1.md` states the new refusal so the contract does not contradict the behavior. (decision: D7, round 1) (evidence: docs/contract/loop-v1.md) (assumption: the request names only tools.go, but the contract documents write_file and replace_text refusals and must stay accurate) (source: request)
- Both tools refuse an empty path through the shared writeDestination helper with error: path is empty; give the file to write and kind file_error (decision: D1, round 1) (constraint: only zero-length path refused, no trimming) (constraint: absent or non-string path keeps badArg refusal) (evidence: tools/tools.go; api/api.go; tools/tools_test.go; docs/contract/loop-v1.md) (assumption: Precedence when an empty path is combined with a malformed other argument is unspecified; existing argument checks keep precedence. Ran a scratch copy outside the checkout showing the correct patch gives the expected driver outputs for all four scenarios; not retained by Kogen.) (source: request)

## Source comparison
- Addressed: acceptance 1 — `write_file` with path `""` and content `x` returns exactly `error: path is empty; give the file to write` with kind `file_error`, and the workspace listing and the existing file's bytes are unchanged (scenario 1); today it is `error:  is a folder...`-style file-system failure with a blank name.
- Addressed: acceptance 2 — `replace_text` with path `""`, old_text `a`, new_text `b` returns the same text and kind (scenario 2); a build that checks only `write_file` is rejected.
- Addressed: acceptance 3 — `write_file` of `notes/a.txt` with `hi` into a workspace without `notes` returns `ok: created notes/a.txt (2 bytes)` and the file holds `hi` (scenario 3).
- Addressed: acceptance 4 — `write_file` with path of one space and content `x` does not return the empty-path refusal and creates the file named with one space (scenario 4); a build that trims is rejected.
- Addressed: absent or non-string `path` keeps its existing malformed-argument refusal; existing tests of it are unchanged.
- Superseded: the replay's expected text `error:  is a folder; choose a file path inside it` for `write_file {"path":"","content":"x"}`.

## Tests
- An empty path is refused by write_file with the exact text and kind file_error, with nothing created or replaced: new Go test in `tools/write_empty_path_test.go` plus acceptance scenario 1 (integration)
- An empty path is refused by replace_text with the exact text and kind file_error: new Go test case in `tools/write_empty_path_test.go` plus acceptance scenario 2 (integration)
- A new path with a missing folder part still creates folder and file: new Go test case in `tools/write_empty_path_test.go` plus acceptance scenario 3 (integration)
- A path of a single space is not treated as empty: new Go test case in `tools/write_empty_path_test.go` plus acceptance scenario 4 (integration)
- The golden replay expects the new text for the recorded empty-path write_file call: update `TestToolsMatchTheElixirResults` in `tools/tools_test.go` (existing)
- Other write_file and replace_text behavior (folder refusal, protected paths, replacement, ambiguity) is unchanged: the existing tests in `tools/` (existing)

## Feasibility
- none
