# Name a folder destination in write_file refusals

Slug: loop-write-file-folder-names-is-folder
Model: not applicable — one write_file call is a pure function of the destination it names; no state is kept between calls
Acceptance:
- .kogen/intents/loop-write-file-folder-names-is-folder/acceptance.feature
- features/steps/loop-write-file-folder-names-is-folder__steps.js
- features/steps/loop-write-file-folder-names-is-folder__driver/main.go

The write_file tool (`Tools.writeFile` in `tools/tools.go`) refuses a destination that is an existing folder only with the raw reason from the replacement-target helper, `error: docs: eisdir`, so the model is not told what to do next. read_file already answers `error: <path> is a folder; use list_files` with the `is_folder` error kind (`api.ToolErrorIsFolder` in `api/api.go`). write_file now refuses a destination that is an existing folder, including one reached through a symlink, with the same `is_folder` error kind and the text `error: <path> is a folder; choose a file path inside it`, where `<path>` is the `path` argument exactly as the model gave it. The refusal comes before any temporary file is created and changes nothing on disk.

Nothing else changes: a new file below folders that do not exist yet is still created together with the missing folders (`ok: created <path> (N bytes)`); a read-only existing regular file is still refused with `error: <path>: eacces` and its old content; every other write_file failure keeps its text and error kind. The old text `error: <path>: eisdir` for a folder destination is removed, not kept as an alternative. replace_text is not changed.

## Decisions
- A write_file destination that is an existing folder, directly or through a symlink that resolves to a folder, is refused with error kind `is_folder` and the exact text `error: <path> is a folder; choose a file path inside it`, path as given; the raw `error: <path>: eisdir` text is removed for this case. (constraint: the refusal changes nothing on disk) (constraint: kind is api.ToolErrorIsFolder, the kind read_file uses) (evidence: tools/tools.go; api/api.go) (source: request)
- The refusal happens before any temporary file is created: the existing replacement-target helper already reports the folder (it returns the EISDIR errno before `createSibling` is called, after following symlinks), so the handler only classifies that errno; no new pre-check, setting or option is added. (constraint: no `.kogen-write-*` temporary file or other entry is left in or beside the folder or the symlink) (evidence: tools/tools.go) (assumption: the implementation may classify the errno where the existing handler reports it; any placement that keeps the observable outcome is acceptable) (source: request)
- A path that is not a folder keeps its present outcome: a new file below missing folders is created with its parents (`ok: created <path> (N bytes)`), and a read-only regular file keeps `error: <path>: eacces` with kind `file_error` and its old content; the folder text is never used for them. (constraint: only the EISDIR case changes) (evidence: tools/tools.go; docs/contract/loop-v1.md) (source: request)
- The existing test conformance/loop_correct_test.go that expects `error: folder: eisdir` and the write_file description in docs/contract/loop-v1.md that lists `eisdir` among refused nonregular targets are updated to the new text and kind; they test the changed behavior. (evidence: conformance/loop_correct_test.go; docs/contract/loop-v1.md) (assumption: the read-only scenario needs a non-root runner, as the existing eacces tests in tools/tools_extra_test.go assume) (source: request)
- write_file refuses an existing folder destination (direct or via symlink) with is_folder and `error: <path> is a folder; choose a file path inside it`, removing the raw eisdir text (decision: D1, round 1) (constraint: no change on disk) (constraint: kind api.ToolErrorIsFolder) (evidence: tools/tools.go; api/api.go) (source: request)
- Refusal precedes temp-file creation because replacementTarget returns EISDIR before createSibling; handler only classifies the errno (decision: D2, round 1) (evidence: tools/tools.go) (assumption: A scratch run of the driver against a patched copy showed the expected is_folder text for a symlink; Kogen readiness is authoritative.) (source: request)
- Non-folder outcomes (new file with missing parents, read-only eacces) unchanged (decision: D3, round 1) (evidence: tools/tools.go; docs/contract/loop-v1.md) (source: request)
- Update conformance/loop_correct_test.go and docs/contract/loop-v1.md for the changed folder text (decision: D4, round 1) (evidence: conformance/loop_correct_test.go; docs/contract/loop-v1.md) (assumption: Read-only scenario needs a non-root runner; scratch driver run as uid 1004 gave eacces.) (source: request)

## Source comparison
- Addressed: acceptance 1 (existing folder: kind is_folder, exact text for path `docs`, not `error: docs: eisdir`, earlier files kept) is the first scenario.
- Addressed: acceptance 2 (symlink to a folder: is_folder, symlink path named, still a symlink to the folder, no temporary file beside it) is the second scenario; the unchanged-workspace comparison covers the no-temporary-file claim and the no-change-on-disk claim for scenario 1.
- Addressed: acceptance 3 (new file below missing folders: `ok: created <path> (N bytes)` and the folders exist) is the third scenario.
- Addressed: acceptance 4 (read-only regular file: `eacces` text, not the folder text, old content kept) is the fourth scenario; error kind `file_error` is the existing kind the code uses for file errors.
- Superseded: the old folder text `error: <path>: eisdir` is removed; conformance/loop_correct_test.go line expecting it is updated.

## Tests
- A write_file destination that is an existing folder or a symlink to one is refused with is_folder, the exact text and no change on disk: the first two acceptance scenarios, and update the folder expectation in conformance/loop_correct_test.go (scenario)
- A new file below missing folders is still created with its folders: the third acceptance scenario (scenario)
- A read-only regular file keeps its eacces refusal and content: the fourth acceptance scenario, and the existing eacces cases in tools/tools_extra_test.go (existing)

## Feasibility
- none
