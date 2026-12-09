# Refuse replace_text on a file over the read limit

Slug: loop-replace-text-refuses-oversized-file
Model: not applicable — the change is a pure function of one call: its arguments and the size of the file the path names; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-refuses-oversized-file/acceptance.feature
- features/steps/loop-replace-text-refuses-oversized-file__steps.js
- features/steps/loop-replace-text-refuses-oversized-file__driver/main.go

The `replace_text` tool (`Tools.replaceText` in `tools/tools.go`) reads the whole target file with an unbounded `os.ReadFile`, while `read_file` refuses a file larger than `maxReadFileBytes` (4194304 bytes) with a file-class error. After the empty `old_text` check and the destination checks (`writeDestination`), and before the file is read, `replaceText` now looks at the target file's size. When the file is larger than `maxReadFileBytes` it returns the file-class error (`api.ToolErrorFile`) with the text `error: file too large to edit: <path> is <size> bytes; the limit is <limit> bytes`, `<path>` as the caller wrote it, and neither reads nor changes the file. A file of exactly 4194304 bytes is edited as before. A path that does not exist still answers `error: <path> does not exist` with the not-found kind. Nothing is removed or replaced; no setting is added and the tool definition text is unchanged.

Build: in `Tools.replaceText`, directly after the `writeDestination` refusal and before `os.ReadFile(abs)`, take `os.Stat(abs)`; when it succeeds, the file is regular and `info.Size() > maxReadFileBytes`, return the refusal above. Any stat error is ignored there so the existing `os.ReadFile` handling still reports a missing file or another read failure. Create `tools/replace_text_too_large_test.go` using the helpers `write` and `newTools` of `tools/helper_test.go` (see `tools/read_file_too_large_test.go`).

## Decisions
- The size check is made with a stat of the resolved destination after the empty old_text check and writeDestination and before the file is read; the file is neither read nor changed when refused. (constraint: an oversized file is not read or changed) (evidence: tools/tools.go; tools/read_file_too_large_test.go) (source: request)
- The refusal is `api.ToolErrorFile` with the text `error: file too large to edit: <path> is <size> bytes; the limit is <limit> bytes`, path as given, limit the existing `maxReadFileBytes`; no setting is added. (constraint: same limit as read_file) (evidence: tools/tools.go) (source: request)
- The comparison is strictly greater than the limit: a file of exactly 4194304 bytes with one occurrence is edited and reports `ok: replaced 1 occurrence`. (decision: D3, round 1) (evidence: tools/tools.go) (source: request)
- The size check comes before the search, so an oversized file with an old_text that does not occur gets the too-large error and not the old_text not found error. (decision: D4, round 1) (evidence: tools/tools.go) (source: request)
- A failed size lookup is not a too-large result: a missing path keeps `error: <path> does not exist` with the not-found kind. (decision: D5, round 1) (evidence: tools/tools.go; tools/replace_text_empty_old_text_first_test.go) (source: request)
- Not reading the content cannot be observed through the returned text; acceptance proves the text, kind, boundary, precedence over not-found-text and unchanged bytes, and the Build requirement to check before `os.ReadFile` is reviewed in code. (decision: D6, round 1) (assumption: no scenario can observe memory use; the order of stat and read is a stated Build requirement) (source: request)
- The size check in replace_text uses os.Stat on the already resolved destination, after the empty old_text check and writeDestination, and refuses only when the stat succeeds, the file is regular and size is strictly greater than maxReadFileBytes (4194304); any stat error falls through to the existing read handling. (decision: D1, round 1) (constraint: file is not read or changed when refused) (constraint: exactly the limit is still edited) (evidence: tools/tools.go; tools/contain.go) (source: request)
- The refusal is failed(api.ToolErrorFile, "error: file too large to edit: <path> is <size> bytes; the limit is <limit> bytes") with path as given, reusing the existing maxReadFileBytes constant. (decision: D2, round 1) (constraint: no new setting) (evidence: tools/tools.go) (source: request)

## Source comparison
- Addressed: scenario 1 — `big.txt` of 4194305 bytes (`alpha` then 4194300 letters a), replaced `alpha` with `omega`, returns exactly `error: file too large to edit: big.txt is 4194305 bytes; the limit is 4194304 bytes`, kind `file_error`, bytes unchanged.
- Addressed: scenario 2 — `at.txt` of exactly 4194304 bytes with one `alpha` returns text starting `ok: replaced 1 occurrence` and now starts with `omega` and is 4194304 bytes (true on the unchanged tree; guards against `>=`).
- Addressed: scenario 3 — oversized `big.txt` with old_text `absent` returns the too-large error, not `not found`, bytes unchanged.
- Addressed: scenario 4 — `missing.txt` returns `error: missing.txt does not exist` with kind `not_found` and not a too-large text (true on the unchanged tree; guards against treating a failed size lookup as too large).

## Tests
- A file larger than 4194304 bytes is refused with the exact text, kind and unchanged bytes, even when old_text does not occur: new Go test in `tools/replace_text_too_large_test.go` plus acceptance scenarios 1 and 3 (integration)
- A file of exactly 4194304 bytes is still edited: new Go test case in `tools/replace_text_too_large_test.go` and acceptance scenario 2 (integration)
- A missing path keeps its not-found error: new Go test case in `tools/replace_text_too_large_test.go`, acceptance scenario 4 and the existing `tools/replace_text_empty_old_text_first_test.go` (integration)
- Other replace_text behavior (ambiguity, identical text, trimmed match): the existing tests in `tools/replace_text_ambiguity_test.go`, `tools/replace_text_identical_test.go`, `tools/replace_text_trimmed_match_test.go` (existing)

## Feasibility
- none
