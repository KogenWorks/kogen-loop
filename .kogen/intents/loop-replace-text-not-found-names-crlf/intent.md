# Say when replace_text misses only for CRLF

Slug: loop-replace-text-not-found-names-crlf
Model: not applicable — the change is a pure function of one file's text and old_text; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-not-found-names-crlf/acceptance.feature
- features/steps/loop-replace-text-not-found-names-crlf__steps.js
- features/steps/loop-replace-text-not-found-names-crlf__driver/main.go

The `replace_text` handler (`Tools.replaceText` in `tools/tools.go`) refuses an `old_text` that is absent from the file with the bare `error: <path>: old_text not found`. A model that copied a multi-line `old_text` from `read_file` output (plain newlines) against a file saved with CRLF line endings gets that bare refusal and retries blindly.

The not-found refusal now adds a hint in one case: `old_text` is absent from the file as written, but occurs exactly once when every CRLF (`\r\n`) of the file is read as a plain newline. The error text then still begins `error: <path>: old_text not found`, and continues by saying that the file uses CRLF line endings and naming the 1-based line on which that single match starts, in the form `starting at line <N>`. The error stays a `file_error` and the file is left byte for byte untouched. When `old_text` is absent even after that reading (including when the file has no CRLF, and when the normalised text matches more than once), the refusal text is exactly what it is today, `error: <path>: old_text not found`, with no mention of CRLF. A single-line `old_text` that is present in a CRLF file still replaces and keeps the file's CRLF endings; nothing about successful replacement, the ambiguity refusal, or the empty `old_text` refusal changes. Nothing is removed and no setting is added.

Build: change the `case 0` refusal in `Tools.replaceText`; add Go tests next to the existing replace_text tests, in `tools/replace_text_ambiguity_test.go` or a new `_test.go` file in `tools/`, using the existing `replaceTextCase` helper, covering the three cases of the acceptance feature (hint with line number and file unchanged; no hint when absent after normalisation; single-line replace keeps CRLF); and extend the `replace_text` section of `docs/contract/loop-v1.md` to describe the CRLF hint beside the not-found text.

## Decisions
- The hint applies only when old_text is absent from the file as written and the file with every `\r\n` replaced by `\n` contains old_text exactly once; the line is the 1-based line of the normalised text on which that match starts, which equals its line in the original file because CRLF normalisation does not change line numbering. (evidence: tools/tools.go) (source: request)
- The hinted error is `error: <path>: old_text not found` followed by text containing the word `CRLF` and `starting at line <N>`; the rest of the wording is the Shaper's choice, and it suggests writing line breaks of old_text as `\r\n`. Acceptance checks only that the text contains `CRLF` and the line number as a whole word, and the not-found words for the unhinted case. (assumption: the exact sentence is the Shaper's choice; only the word CRLF and the line number are contractual) (source: request)
- When old_text is absent even after normalisation, the refusal text stays exactly `error: <path>: old_text not found`; no hint is attached to every miss in a CRLF file. (evidence: tools/tools.go) (source: request)
- The hinted refusal keeps error kind `file_error` and leaves the file byte for byte unchanged; the hint never writes the file. (evidence: tools/tools.go) (source: request)
- A found old_text still replaces exactly as before: the file is written with `strings.Replace` on the original bytes, so CRLF endings elsewhere are preserved; no normalisation is applied when writing. (evidence: tools/tools.go) (source: request)
- When the normalised text matches more than once, the refusal stays the plain not-found text; the ambiguity refusal is only for matches in the file as written. (assumption: the request hints only when the normalised text would match exactly once) (source: request)
- No setting is added and the tool definition in `tools/defs.go` is not changed. (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)

## Source comparison
- Addressed: two-line old_text `alpha\nbeta` in `one\r\nalpha\r\nbeta\r\nthree\r\n` is refused with an error containing `CRLF` and `line 2`, file unchanged (scenario 1).
- Addressed: `alpha\nbeta` in `alpha\r\ngamma\r\n` is refused with `old_text not found` and no `CRLF` (scenario 2), rejecting a hint attached to every miss.
- Addressed: single-line `beta` replaced with `BETA` in `alpha\r\nbeta\r\n` returns `ok` and leaves `alpha\r\nBETA\r\n` (scenario 3), rejecting an implementation that rewrites with plain newlines.
- Addressed: tests next to the existing replace_text tests (see Tests). Superseded: the bare not-found text only for the CRLF-only miss; it stays for every other miss. Existing coverage of the bare text in `.kogen/intents/loop-replace-text-in-file-tool` stays valid.

## Tests
- A CRLF-only miss names CRLF and the 1-based start line, kind file_error, file unchanged: a Go test in `tools` calling `Tools.RunClassified` through `replaceTextCase`, plus acceptance scenario 1 (integration)
- A miss that stays a miss after normalisation keeps the plain not-found text without CRLF: a Go test with `alpha\r\ngamma\r\n`, plus acceptance scenario 2 (integration)
- A single-line old_text in a CRLF file still replaces and keeps CRLF endings: a Go test, plus acceptance scenario 3 (integration)
- Ambiguity, empty old_text and unique replacement behavior stays: existing tests in `tools/replace_text_ambiguity_test.go` (existing)

## Feasibility
- none
