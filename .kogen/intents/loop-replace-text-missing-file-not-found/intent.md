# Make replace_text on a missing file say it does

Slug: loop-replace-text-missing-file-not-found
Model: not applicable — the change is a pure function of one call's arguments and the target file's presence; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-missing-file-not-found/acceptance.feature
- features/steps/loop-replace-text-missing-file-not-found__steps.js
- features/steps/loop-replace-text-missing-file-not-found__driver/main.go

The `replace_text` tool (`Tools.replaceText` in `tools/tools.go`) today answers a target file that does not exist with the generic file error `error: <path>: enoent` and the `file_error` kind (`api.ToolErrorFile`). `read_file` (`Tools.readFile`) answers the same case with `error: <path> does not exist` and the `not_found` kind (`api.ToolErrorNotFound`, defined in `api/api.go`). `replace_text` now answers a missing target file the same way, so the model recognises that it must create the file with `write_file` instead of retrying the edit. The result is the exact text `error: <path> does not exist` with error kind `not_found`; nothing is created (no file, no folder). A missing parent folder (for example `notes/todo.md` with no `notes`) counts as a missing file. Every other read failure keeps its current text and kind, and an existing file whose `old_text` is absent keeps `error: <path>: old_text not found` with the `file_error` kind and unchanged content. No setting is added.

Build: in `Tools.replaceText`, directly after `data, err := os.ReadFile(abs)` and before the generic `err != nil` branch, return `failed(api.ToolErrorNotFound, "error: "+path+" does not exist")` when `isErrno(err, syscall.ENOENT)` (the same test `readFile` uses). Append tests to `tools/tools_extra_test.go` (helpers `newTools` and `write` of `tools/helper_test.go`, calls through `RunClassified`) for the four acceptance scenarios plus one case where the target path is an existing folder, which keeps the generic text `error: <path>: eisdir` and the `file_error` kind. In `docs/contract/loop-v1.md` add `replace_text` of a missing file to the `not_found` row of the error-kind table and remove "a missing file" from the `file_error` row's replace_text list, and in the `### replace_text` section state that a missing file (or a missing parent folder) is `error: <path> does not exist` with kind `not_found`, leaving the other listed refusals as `file_error`.

## Decisions
- A missing target file of `replace_text` is reported as exactly `error: <path> does not exist` with error kind `not_found`, the text and kind `read_file` gives. (decision: D1, round 1) (constraint: the text never contains the raw atom `enoent`) (evidence: tools/tools.go; api/api.go) (source: request)
- Only a read failure whose errno is ENOENT takes the new answer; every other read failure keeps `error: <path>: <reason>` with `file_error`. (decision: D2, round 1) (constraint: no other read failure changes text or kind) (evidence: tools/tools.go) (source: request)
- A missing file leaves the workspace untouched: no file and no parent folder is created, whatever `old_text` is. (decision: D3, round 1) (constraint: nothing is created when the file is missing) (evidence: tools/tools.go; docs/contract/loop-v1.md) (source: request)
- The missing-file check precedes the empty `old_text` check, as the read already does today; an existing file whose `old_text` is absent keeps `error: <path>: old_text not found` with kind `file_error` and its content unchanged. (decision: D4, round 1) (evidence: tools/tools.go) (source: request)
- `docs/contract/loop-v1.md` is updated so the error-kind table and the replace_text section do not contradict the new behavior. (decision: D5, round 1) (evidence: docs/contract/loop-v1.md) (assumption: the request names only tools.go and the test file, but the contract currently lists a missing replace_text file as a file_error and must stay accurate) (source: request)
- No existing test or golden record expects the old `enoent` text for `replace_text`, so no existing expectation is changed. (decision: D6, round 1) (evidence: tools/tools_test.go; tools/testdata/tools_golden.json) (source: request)

## Source comparison
- Addressed: acceptance 1 — replace_text on absent `nope.txt` returns exactly `error: nope.txt does not exist` (not `error: nope.txt: enoent`) and creates no `nope.txt` (scenario 1).
- Addressed: acceptance 2 — the same call carries error kind `not_found`; today it is `file_error` (scenario 2).
- Addressed: acceptance 3 — absent `notes/todo.md` with a non-empty old_text is reported as `error: notes/todo.md does not exist` and `notes` is not created (scenario 3).
- Addressed: acceptance 4 — an existing file with an absent old_text returns `error: <path>: old_text not found`, kind `file_error`, content unchanged (scenario 4).
- Addressed: tests in `tools/tools_extra_test.go`, per the request.
- Retired: the old missing-file answer `error: <path>: enoent` of replace_text is removed; no alias is kept.

## Tests
- A missing file is reported as `error: <path> does not exist` with kind `not_found` and nothing is created: new Go test in `tools/tools_extra_test.go` plus acceptance scenarios 1, 2 and 3 (integration)
- An existing file with an absent old_text keeps the `old_text not found` text and `file_error` kind, content unchanged: new Go test in `tools/tools_extra_test.go` plus acceptance scenario 4 (integration)
- Other read failures keep their text and kind (an existing folder as target gives `error: <path>: eisdir`, `file_error`): new Go test case in `tools/tools_extra_test.go` (integration)
- The remaining replace_text behavior (ambiguity, identical text, protected paths, empty path) is unchanged: the existing replace_text tests in `tools/` (existing)

## Feasibility
- none
