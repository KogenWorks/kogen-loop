# Name the folder when list_files finds no files

Slug: loop-list-files-empty-folder-names-folder
Model: not applicable — one list_files call is a pure function of the path it names and the repository it lists; no state is kept between calls
Acceptance:
- .kogen/intents/loop-list-files-empty-folder-names-folder/acceptance.feature
- features/steps/loop-list-files-empty-folder-names-folder__steps.js
- features/steps/loop-list-files-empty-folder-names-folder__driver/main.go

The list_files tool (`Tools.listFiles` in `tools/tools.go`, described in `tools/defs.go`) answers the bare `(no files)` when Git lists nothing, so the model cannot tell which folder was empty or whether the path was taken as given. When the caller passes a `path` naming an existing folder that holds no tracked or untracked non-ignored files, the reply is now `(no files under <path>)`, where `<path>` is the `path` argument exactly as the caller wrote it (a trailing slash kept, a relative path not made absolute). When no `path` is given, or the path is `.` (or otherwise names the repository root itself), the whole repository is listed and an empty one still answers exactly `(no files)`. The old bare text for a folder is removed, not kept as an alternative.

Nothing else changes: a folder holding only ignored files is an empty result, not an error and not a missing folder; a path that does not exist keeps `error: <path> does not exist` with kind `not_found`; non-empty listings, error texts, root containment and the tool definition text are as before.

## Decisions
- A list_files call whose `path` names an existing folder that holds no tracked or untracked non-ignored files replies exactly `(no files under <path>)` with `<path>` the argument as written, with no normalisation or absolute path, and is not an error. (decision: D1, round 1) (constraint: a trailing slash, as in `emptydir/`, is echoed unchanged) (constraint: a folder holding only ignored files gets the same reply, not an error) (evidence: tools/tools.go; tools/tools_test.go) (source: request)
- When no `path` is given, or the path is `.` or otherwise resolves to the repository root (the existing pathspec helper returns no pathspec for it), an empty repository still replies exactly `(no files)` with no `under` suffix. (decision: D2, round 1) (constraint: never `under .` and never an empty name) (evidence: tools/tools.go) (assumption: a path such as `""` or `dir/..` that resolves to the root is treated like `.`, since the request names only the absent and `.` cases and the whole repository is listed for it) (source: request)
- The old bare `(no files)` reply for a folder is removed; the existing expectations that pin it are updated: `tools/tools_test.go` (the `emptydir` case of `TestListAndSearchRefuseAMissingPath`) and the `{"path":"build"}` call of `tools/testdata/tools_golden.json` (result becomes `(no files under build)`), and the `(no files)` sentences of `docs/contract/loop-v1.md` that describe empty output. (decision: D3, round 1) (evidence: tools/tools_test.go; tools/testdata/tools_golden.json; docs/contract/loop-v1.md) (assumption: the golden calls for `missing` and `a\u0000b` are already superseded in tools_test.go by not-found refusals and stay unchanged; search_text keeps `(no matches)`) (source: request)
- Acceptance seeds a temporary Git repository and calls the real `tools.Tools` list_files through a small Go driver, like the sibling write_file acceptance. (decision: D4, round 1) (evidence: tools/tools.go; features/steps/loop-write-file-folder-names-is-folder__steps.js; features/steps/loop-write-file-folder-names-is-folder__driver/main.go) (assumption: a scratch run of the driver against a patched copy gave the four expected replies; Kogen readiness is authoritative) (source: request)

## Source comparison
- Addressed: acceptance 1 (existing empty folder `emptydir`: exactly `(no files under emptydir)`, not the old text, not an absolute path) is scenario 1.
- Addressed: acceptance 2 (folder holding only ignored files, `build`: `(no files under build)`, not an error) is scenario 2.
- Addressed: acceptance 3 (`emptydir/` echoed as written) is scenario 3.
- Addressed: acceptance 4 (no `path`, repository without files: exactly `(no files)`) is scenario 4.
- Superseded: the bare `(no files)` reply for a folder, in `tools/tools_test.go` and the `build` golden call.
- Kept: `(no files)` for the whole repository, not-found refusals, `(no matches)` of search_text.

## Tests
- A list_files call on an existing empty folder, an ignored-only folder or a folder with a trailing slash replies `(no files under <path>)` as written, and an empty repository without a path replies `(no files)`: the four acceptance scenarios (scenario)
- The `emptydir` expectation in `TestListAndSearchRefuseAMissingPath` becomes `(no files under emptydir)`: update `tools/tools_test.go` (unit)
- The golden `list_files` call for `build` expects `(no files under build)`: update `tools/testdata/tools_golden.json`, replayed by `TestToolsMatchTheElixirResults` (existing)
- Not-found paths, non-empty listings and search_text `(no matches)` keep their results: the existing tools tests (existing)

## Feasibility
- none
