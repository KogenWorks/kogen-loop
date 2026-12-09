# Refuse an empty path in read_file

Slug: loop-read-file-refuses-empty-path
Model: not applicable — the change is a pure function of one call's path argument; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-read-file-refuses-empty-path/acceptance.feature
- features/steps/loop-read-file-refuses-empty-path__steps.js
- features/steps/loop-read-file-refuses-empty-path__driver/main.go

The `read_file` tool (`Tools.readFile` in `tools/tools.go`) today resolves a `path` that is the empty string to the workspace root and returns the folder refusal `error:  is a folder; use list_files` with a blank name and the `is_folder` error kind, which tells the model nothing about its mistake. An empty `path` string is now refused before any file is read, with the text `error: path is empty; give the path of a file to read`, no error kind, and the malformed class `missing_argument` (`api.MalformedMissingArgument`, defined in `api/api.go`). Only the exact empty string is refused: a path of a single space is a file name like any other, and `.` still names the workspace root and keeps `error: . is a folder; use list_files` with the `is_folder` kind. No setting is added and the tool definition text is not changed. This replaces the old result for an empty path; the folder refusal of every other path is unchanged.

Build: in `Tools.readFile`, right after the `stringArg` / `badArg` refusal for `path` and before the `lineArg` calls, return `Classified{Text: "error: path is empty; give the path of a file to read", MalformedClass: api.MalformedMissingArgument}` when `path == ""`. Create `tools/read_file_empty_path_test.go` (helpers `write` and `newTools` of `tools/helper_test.go`, calls through `RunClassified`) covering the four acceptance scenarios. The replay `TestToolsMatchTheElixirResults` in `tools/tools_test.go` records `read_file {"path":""}` as `error:  is a folder; use list_files` in `tools/testdata/tools_golden.json`; leave the golden file and every other existing read_file expectation unchanged and add an override for that one call in the replay's existing override maps (the way other superseded results are kept there), expecting the new text. In `docs/contract/loop-v1.md` add the empty `path` of `read_file` to the `missing_argument` row of the malformed-class table and state the refusal text next to the `read_file` argument-check notes.

## Decisions
- An empty `path` string of `read_file` is refused with the exact text `error: path is empty; give the path of a file to read`, before any file is read and with no error kind. (decision: D1, round 1) (constraint: the result of an empty path is never the folder refusal) (evidence: tools/tools.go; tools/read_file_too_large_test.go) (source: request)
- The refusal is classified as the malformed class `missing_argument` (`api.MalformedMissingArgument`), the same class `badArg` gives an absent `path`. (decision: D2, round 1) (constraint: no error kind is set; the class is the only classification) (evidence: api/api.go; tools/tools.go) (source: request)
- Only the exact empty string is empty: no whitespace trimming, so a path of one space reads the file of that name, and `.` is not empty and keeps `error: . is a folder; use list_files` with kind `is_folder`. (decision: D3, round 1) (constraint: a path of a single space never gives `path is empty`) (evidence: tools/tools.go; tools/read_file_too_large_test.go) (source: request)
- The empty-path check sits right after the existing `path` argument refusal and before the `start_line` and `end_line` checks, so an empty path with `start_line` 2 gives the same path refusal. (decision: D4, round 1) (constraint: line arguments are not examined before the empty path check) (evidence: tools/tools.go) (source: request)
- The golden replay in `tools/tools_test.go` gets an override for the one recorded call `read_file {"path":""}` while `tools/testdata/tools_golden.json` stays unchanged, because the replay would otherwise fail on the new text although the request leaves existing expected outputs unchanged. (decision: D5, round 1) (evidence: tools/tools_test.go; tools/testdata/tools_golden.json) (assumption: that an override in the replay test, not a golden-file edit, is the wanted way to keep that recorded call consistent) (source: request)
- `docs/contract/loop-v1.md` states the `missing_argument` row and the read_file argument checks, so the contract does not contradict the new behavior. (decision: D6, round 1) (evidence: docs/contract/loop-v1.md) (assumption: the request names only tools.go and the test file, but the contract lists the classes of missing-argument refusals and must stay accurate) (source: request)

## Source comparison
- Addressed: acceptance 1 — `read_file` with `path` set to the empty string returns exactly `error: path is empty; give the path of a file to read`, malformed class `missing_argument` and no error kind (scenario 1); today it is `error:  is a folder; use list_files` with kind `is_folder`.
- Addressed: acceptance 2 — a workspace file named with one space holding `hello` and a newline, read by path `" "`, returns `1\thello` and not text containing `path is empty` (scenario 2); a build that trims whitespace is rejected.
- Addressed: acceptance 3 — an empty path with `start_line` 2 returns exactly the same refusal and class (scenario 3).
- Addressed: acceptance 4 — path `.` returns `error: . is a folder; use list_files` with kind `is_folder` (scenario 4); a build that refuses every root-resolving path as empty is rejected.
- Addressed: new test file `tools/read_file_empty_path_test.go`; existing read_file tests and expected outputs left unchanged.
- Superseded: the recorded result `error:  is a folder; use list_files` of `read_file {"path":""}` in the golden replay, which the replay test now overrides.

## Tests
- An empty path is refused with the exact text, no error kind and class missing_argument, with or without a line argument: new Go test in `tools/read_file_empty_path_test.go` plus acceptance scenarios 1 and 3 (integration)
- A path of a single space is not treated as empty: new Go test case in `tools/read_file_empty_path_test.go` and acceptance scenario 2 (integration)
- The path `.` keeps the root-folder refusal with the is_folder kind: new Go test case in `tools/read_file_empty_path_test.go`, acceptance scenario 4 and the existing `TestReadFileTooLarge` and `tools/read_contain_test.go` cases (integration)
- The other read_file behavior (binary, empty file, line ranges, not found) is unchanged: the existing read_file tests in `tools/` (existing)

## Feasibility
- none
