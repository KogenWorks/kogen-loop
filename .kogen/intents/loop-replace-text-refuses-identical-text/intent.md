# Refuse a replace_text call with identical text

Slug: loop-replace-text-refuses-identical-text
Model: not applicable — the change is a pure function of one call: the file text, old_text and new_text; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-refuses-identical-text/acceptance.feature
- features/steps/loop-replace-text-refuses-identical-text__steps.js
- features/steps/loop-replace-text-refuses-identical-text__driver/main.go

The `replace_text` handler (`Tools.replaceText` in `tools/tools.go`) today rewrites the file and answers a bare success when `new_text` equals `old_text` and `old_text` occurs exactly once, so the model believes it made an edit when nothing changed. Once `old_text` is known to be non-empty and to occur exactly once, a call with identical `old_text` and `new_text` writes nothing and is refused as conflicting arguments (`MalformedClass` `api.MalformedConflictingArguments`, the class `read_file` uses for `end_line` before `start_line`) with the text `error: <path>: old_text and new_text are identical; nothing to change`, where `<path>` is the path argument as given. The refusals for a missing file, a not-found `old_text`, an ambiguous `old_text` and an empty `old_text` are decided before this check and keep their text and error kind; a genuine edit (different new text) keeps its success answer.

Build: in `Tools.replaceText`, after the `switch` over `strings.Count(content, oldText)` has accepted exactly one occurrence and before the edit is computed and written, return `Classified{Text: "error: " + path + ": old_text and new_text are identical; nothing to change", MalformedClass: api.MalformedConflictingArguments}` when `oldText == newText`. Create `tools/replace_text_identical_test.go` using the helpers of `tools/replace_text_ambiguity_test.go`. No setting is added and the tool definition text is not changed.

## Decisions
- The refusal text is exactly `error: <path>: old_text and new_text are identical; nothing to change` with `<path>` the path argument as given; a constant, not a setting. (constraint: the file is not written, so its bytes and modification time stay as they were) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- The refusal is classed as conflicting arguments, expressed as `Classified.MalformedClass` = `api.MalformedConflictingArguments` with no `ErrorKind`, the way the existing conflicting-arguments refusal of `read_file` is built. (evidence: api/api.go; tools/tools.go; tools/tools_extra_test.go) (assumption: that "classed as conflicting arguments" means the MalformedClass field, not an ErrorKind) (source: request)
- The identical-text check runs only after old_text is known to be non-empty and to occur exactly once: a file that cannot be read, an empty old_text, a not-found old_text and an ambiguous old_text keep their existing refusals even when new_text equals old_text. (constraint: not-found, ambiguous and empty old_text refusals are decided before this new check) (evidence: tools/tools.go) (source: request)
- A call whose new_text differs from old_text is unchanged and answers the existing success text. (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- The refusal text is exactly `error: <path>: old_text and new_text are identical; nothing to change`, path as given, and nothing is written. (decision: D1, round 1) (constraint: file bytes and modification time unchanged) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- The refusal is classed as conflicting arguments via Classified.MalformedClass = api.MalformedConflictingArguments, with no ErrorKind. (decision: D2, round 1) (evidence: api/api.go; tools/tools.go; tools/tools_extra_test.go) (assumption: That 'classed as conflicting arguments' means MalformedClass rather than an ErrorKind; the only conflicting-arguments class in the repository is MalformedConflictingArguments. A scratch run of the driver against a correct-patch copy of the repo printed class conflicting_arguments and the expected text.) (source: request)
- The identical-text check runs after the exactly-one-occurrence switch, so missing-file, empty, not-found and ambiguous refusals keep precedence. (decision: D3, round 1) (evidence: tools/tools.go) (source: request)

## Source comparison
- Addressed: `a.txt` holding `one\ntwo\n`, old_text `two`, new_text `two` returns exactly `error: a.txt: old_text and new_text are identical; nothing to change`, classed as conflicting arguments, and the file still holds `one\ntwo\n` (scenario 1).
- Addressed: `b.txt` holding `x\ny\n` with its modification time set to a fixed past instant, old_text `y`, new_text `y`: contents and modification time are unchanged (scenario 2).
- Addressed: `c.txt` holding `alpha\n`, old_text `beta`, new_text `beta` returns `error: c.txt: old_text not found`, not the identical-text refusal (scenario 3).
- Addressed: `d.txt` holding `one\ntwo\n`, old_text `two`, new_text `three` still succeeds with the existing success answer and the file holds `one\nthree\n` (scenario 4); this scenario and scenario 3 describe behavior that is already true on the unchanged tree and guard against over-refusal.
- Addressed: the new test file `tools/replace_text_identical_test.go`.

## Tests
- A unique match with identical old_text and new_text is refused with the exact text, classed as conflicting arguments, and writes nothing (file bytes and modification time unchanged): new Go test in `tools/replace_text_identical_test.go` using `replaceTextCase`-style helpers of `tools/replace_text_ambiguity_test.go`, plus acceptance scenarios 1 and 2 (integration)
- A missing old_text with identical new text is still reported as not found: new Go test case in `tools/replace_text_identical_test.go` and acceptance scenario 3 (integration)
- A genuine edit still succeeds with the existing success answer: acceptance scenario 4 and the existing `TestReplaceTextUniqueStillReplaces` (existing)
- Ambiguity, empty old_text and CRLF refusals keep their text: the existing tests in `tools/replace_text_ambiguity_test.go` (existing)

## Feasibility
- none
