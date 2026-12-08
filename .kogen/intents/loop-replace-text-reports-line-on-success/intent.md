# Report the line replace_text changed

Slug: loop-replace-text-reports-line-on-success
Model: not applicable — the change is a pure function of one call: the file text before the edit, old_text and new_text; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-reports-line-on-success/acceptance.feature
- features/steps/loop-replace-text-reports-line-on-success__steps.js
- features/steps/loop-replace-text-reports-line-on-success__driver/main.go

The `replace_text` handler (`Tools.replaceText` in `tools/tools.go`) answers every successful edit with the bare text `ok`, so the model cannot tell where the edit landed and spends a turn re-reading the file. The success text is now `ok: replaced 1 occurrence at line <N>; file now has <M> lines`. `<N>` is the 1-based line, in the file as it was before the edit, on which the replaced `old_text` started (for a multi-line `old_text`, its first line). `<M>` is the number of lines of the edited file counted the way the `lineCount` helper of `tools/tools.go` (used by `read_file`) counts them: a final newline ends the last line instead of starting another, so `one\ntwo\n` has 2 lines and `a\nx\nd` has 3.

Nothing else changes: failed and refused calls (missing file, `old_text` not found including the CRLF hint, ambiguous, empty `old_text`, protected path) keep their text and error kind, the bytes written to disk are as before, the tool definition text in `tools/defs.go` is not changed, and no setting is added. The old success text `ok` is removed, not kept as an alias.

Build: change the success return of `Tools.replaceText` (compute `<N>` from the original content before the replacement and `<M>` with `lineCount` of the edited content); update the two existing assertions of `ok` in `tools/replace_text_ambiguity_test.go` (`TestReplaceTextUniqueStillReplaces`, `TestReplaceTextSingleLinePreservesCRLF`) to the new text; add Go tests in that file or in a new `_test.go` file beside it covering the three acceptance scenarios; and replace `success is \`ok\`` in the `replace_text` section of `docs/contract/loop-v1.md` by a statement of the new success text.

## Decisions
- The success text is exactly `ok: replaced 1 occurrence at line <N>; file now has <M> lines` with decimal numbers and no path, and the word `lines` is used for every `<M>`, including 1; it is a constant format, not a setting. (constraint: the old text `ok` is removed) (constraint: failed and refused calls keep their existing text and error kind) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- `<N>` is 1 plus the number of newline characters in the original content before the first byte of the single match, so a multi-line `old_text` is reported at its first line, and the line is taken before the edit, not after. (constraint: never the last line of the match and never a position in the edited file) (evidence: tools/tools.go) (source: request)
- `<M>` is `lineCount` of the edited file content: newline count, plus one when the text is non-empty and does not end in a newline; it reflects the replacement, not the file before the edit. (constraint: counted the way the read_file line-count helper counts) (evidence: tools/tools.go) (source: request)
- Matching and replacement are unchanged (`strings.Count`/`strings.Replace` on the original bytes, so CRLF endings are preserved); for a CRLF file a line break still counts as one newline character, so numbering is as `read_file` shows it. (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- The older intents' acceptance features that assert the bare `ok` from replace_text are history of the behavior this request changes; the Go tests that assert `ok` are updated here, and the tool definition text in `tools/defs.go` is not changed because it does not state the success text. (evidence: tools/defs.go; tools/replace_text_ambiguity_test.go) (assumption: the request names only tools.go, loop-v1.md and the tests as places to change) (source: request)
- replace_text success text is exactly `ok: replaced 1 occurrence at line <N>; file now has <M> lines` (word lines always), constant format, old `ok` removed (decision: D1, round 1) (constraint: failed and refused calls keep existing text and error kind) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- <N> is 1 + newlines before the match in the original content (first line of a multi-line match, before the edit) (decision: D2, round 1) (evidence: tools/tools.go) (source: request)
- <M> is lineCount of the edited content (decision: D3, round 1) (evidence: tools/tools.go) (source: request)
- Matching and replacement unchanged; CRLF endings preserved (decision: D4, round 1) (evidence: tools/tools.go) (source: request)
- Older intents' acceptance features asserting bare ok are history; Go tests asserting ok are updated; tools/defs.go untouched (decision: D5, round 1) (evidence: tools/defs.go; tools/replace_text_ambiguity_test.go) (assumption: The request names only tools.go, loop-v1.md and the tests as places to change.) (source: request)

## Source comparison
- Addressed: `a.txt` holding `one\ntwo\nthree\nfour\n`, old_text `three`, new_text `3` returns `ok: replaced 1 occurrence at line 3; file now has 4 lines` and the file holds `one\ntwo\n3\nfour\n` (scenario 1).
- Addressed: `b.txt` holding `a\nb\nc\nd`, old_text `b\nc`, new_text `x` returns `ok: replaced 1 occurrence at line 2; file now has 3 lines` and the file holds `a\nx\nd`, rejecting a report of the line after the edit or the last line of the match (scenario 2).
- Addressed: `c.txt` holding `x\ny\n`, old_text `y`, new_text `p\nq\nr` returns `ok: replaced 1 occurrence at line 2; file now has 4 lines`, rejecting a line count from before the edit (scenario 3).
- Addressed: documentation of the new success text in the `replace_text` section of `docs/contract/loop-v1.md`; tests in `tools/replace_text_ambiguity_test.go` or a new test file beside it.
- Superseded: the bare success text `ok` of `replace_text` and the tests asserting it.

## Tests
- A unique match reports its 1-based start line and the edited file's line count; a multi-line old_text is reported at its first line; a replacement that adds lines changes the total: Go tests in `tools` through `Tools.RunClassified` for the three cases, plus the three acceptance scenarios (integration)
- The existing unique-replacement and CRLF single-line tests expect the new success text and the same file bytes: `TestReplaceTextUniqueStillReplaces` and `TestReplaceTextSingleLinePreservesCRLF`, updated (existing)
- Ambiguity, not-found, CRLF hint and empty old_text refusals keep their text: the existing tests in `tools/replace_text_ambiguity_test.go` (existing)

## Feasibility
- none
