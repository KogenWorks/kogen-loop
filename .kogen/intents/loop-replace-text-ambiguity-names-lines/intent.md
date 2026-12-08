# Name the lines when replace_text is ambiguous

Slug: loop-replace-text-ambiguity-names-lines
Model: not applicable — the change is a pure function of one file's text and old_text; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-ambiguity-names-lines/acceptance.feature
- features/steps/loop-replace-text-ambiguity-names-lines__steps.js
- features/steps/loop-replace-text-ambiguity-names-lines__driver/main.go

The `replace_text` handler (`Tools.replaceText` in `tools/tools.go`) refuses an `old_text` that occurs more than once with only the words that it occurs more than once, so the model must re-read the whole file and guess a longer anchor. The refusal now also states how many times `old_text` occurs and the 1-based line number on which each occurrence starts, for at most the first 5 occurrences, followed by a note that more occurrences exist when there are more than 5. The refusal stays an error of the file kind (`api.ToolErrorFile`, `file_error`) and the file stays untouched.

An empty `old_text` is also refused, with an error saying `old_text must not be empty`, instead of being counted as a match; an empty `old_text` can therefore no longer insert text into an empty file. A unique anchor still replaces exactly as before and returns `ok`.

The ambiguity text keeps the existing words `old_text is ambiguous`, so `.kogen/intents/loop-replace-text-in-file-tool` stays valid. Nothing is removed. `docs/contract/loop-v1.md` (the `replace_text` section) describes the new ambiguity text and the empty `old_text` refusal.

## Decisions
- The ambiguity error is `error: <path>: old_text is ambiguous: it occurs <N> times, starting on lines <l1>, <l2>, ...`, with `<N>` the total count of non-overlapping occurrences (the same occurrences `strings.Replace` would see) and one line number per occurrence, in file order, in ascending order; two occurrences starting on the same line list that line twice. The line of an occurrence is the line on which its first character sits, counting from 1. (evidence: tools/tools.go) (source: request)
- At most the first 5 occurrences are listed; when more than 5 occur, the text ends with a note containing the word `more` (` (more occurrences exist)`) and does not list the sixth or later line. When 5 or fewer occur, every occurrence is listed and no such note appears. (evidence: tools/tools.go) (source: request)
- Apart from the path prefix and any quoted old_text, the ambiguity text contains no integer other than the count and the listed line numbers, so a caller can read them unambiguously; the wording around them is not otherwise fixed. (assumption: the exact sentence is the Shaper's choice; only the count, the line numbers, the `old_text is ambiguous` words and the `more` note are contractual) (source: request)
- The ambiguity refusal keeps error kind `file_error` and leaves the file byte for byte unchanged; no occurrence, including the first, is replaced. (evidence: tools/tools.go) (source: request)
- An empty `old_text` is refused as `error: <path>: old_text must not be empty` with error kind `file_error`, before any change is made, so an existing empty file stays empty. The `file_error` kind for it is the Shaper's choice, consistent with the other `old_text` refusals; it is not a malformed-argument class because `old_text` is a present string. (evidence: tools/tools.go) (assumption: the kind of the empty old_text refusal is not stated by the request) (source: request)
- A unique old_text keeps working unchanged: result `ok`, the single occurrence replaced, the rest of the file byte for byte unchanged. (evidence: tools/tools.go) (source: request)
- No setting is added: the limit of 5 listed lines is a constant. The tool definition text in `tools/defs.go` and its golden file are not changed. (evidence: tools/defs.go) (source: request)

## Source comparison
- Addressed: repeated old_text names the count and the 1-based start lines (scenario `A file holds the line `x = 1` on lines 2 and 5 ...`: count 2, lines 2 and 5, file byte identical, kind file error).
- Addressed: at most the first 5 lines and a note that more exist (scenario `A file holds seven separate lines ...`: count 7, lines 1 to 5, a `more` note; lines 6 and 7 are not listed).
- Addressed: empty old_text refused with `old_text must not be empty`, file still empty (scenario `An existing empty file is given to replace_text ...`).
- Addressed: a unique old_text still replaces and returns `ok` (scenario `A file holds `x = 1` once ...`).
- Superseded: the former text `old_text is ambiguous: it occurs more than once` in `tools/tools.go` and in the `replace_text` section of `docs/contract/loop-v1.md`; the former behavior of counting an empty old_text as a match. The existing `.kogen/intents/loop-replace-text-in-file-tool` scenario that expects the word `ambiguous` stays satisfied.
- Omitted by the request: new tool parameters, a configurable limit, matching by regular expression.

## Tests
- A repeated old_text names the count and the 1-based start lines, error kind file, file unchanged: a Go test in `tools` calling `Tools.RunClassified` for `replace_text` on a file holding `x = 1` on lines 2 and 5, plus the acceptance scenario for it (integration)
- At most 5 lines are listed and a note says more exist: the seven-line `foo` case in the same Go test file and its acceptance scenario (integration)
- An empty old_text is refused with `old_text must not be empty` and an empty file stays empty: a Go test in `tools` plus its acceptance scenario (integration)
- A unique old_text still replaces and returns `ok`: its acceptance scenario, plus the existing scenario `A model asks to replace one unique line in a three-line file` of `.kogen/intents/loop-replace-text-in-file-tool` (existing)

## Feasibility
- none
