# Name a replace_text match that differs by edge

Slug: loop-replace-text-not-found-names-trimmed-match
Model: not applicable — the change is a pure function of one call's arguments and the file's bytes; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-not-found-names-trimmed-match/acceptance.feature
- features/steps/loop-replace-text-not-found-names-trimmed-match__steps.js
- features/steps/loop-replace-text-not-found-names-trimmed-match__driver/main.go

The `replace_text` tool (`Tools.replaceText` in `tools/tools.go`) answers an `old_text` that is not found with `error: <path>: old_text not found`, adding a hint only when the file uses CRLF line endings. A common failed edit is an `old_text` that carries extra or missing leading or trailing spaces, tabs or blank lines. When `old_text` is not found, but `old_text` with its leading and trailing spaces, tabs and newlines removed is non-empty and occurs exactly once in the file, the not-found error now also ends with `; old_text matches once without its leading and trailing whitespace, starting at line N; remove that whitespace from old_text`, where N is the 1-based line on which that trimmed match starts in the file. The error kind stays `file_error` (`api.ToolErrorFile`) and the file is never changed by such a call. When the trimmed text is empty, absent, or occurs more than once, the answer stays the plain `error: <path>: old_text not found`. No setting is added; nothing is removed.

Build: in the `case 0:` branch of `Tools.replaceText`, after the existing CRLF hint and before the `failed(...)` return, compute `strings.Trim(oldText, " \t\n")`; when it is non-empty and `strings.Count(content, trimmed) == 1`, append the hint above with N = 1 + the number of `\n` before the match in `content`. Create `tools/replace_text_trimmed_match_test.go` (helper `replaceTextCase` of `tools/replace_text_ambiguity_test.go`) that calls replace_text and asserts the exact full text, kind `file_error` and an unchanged file for: `alpha\nbeta\ngamma\n` with `  beta\n` (line 2), `alpha\nbeta\n` with `beta ` (line 2), `alpha\nbeta\n` with `\n\t\nalpha\t\n\n` (line 1), and the plain error for `alpha\nbeta\nbeta\n` with ` beta `, `alpha\n` with `   `, and `alpha\n` with ` zeta `. In `docs/contract/loop-v1.md`, in the `replace_text` paragraph, state the hint after the `old_text not found` form.

## Decisions
- The not-found refusal gains the trimmed-match hint only when the trimmed old_text (spaces, tabs, newlines removed from both ends) is non-empty and occurs exactly once in the file's bytes; in every other not-found case the text is the plain `error: <path>: old_text not found` (plus the existing CRLF hint where it applies). (decision: D1, round 1) (constraint: an empty trimmed text never produces a hint) (constraint: a trimmed text that occurs more than once or not at all never produces a hint) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (source: request)
- The hint text is exactly `; old_text matches once without its leading and trailing whitespace, starting at line N; remove that whitespace from old_text`, with N the 1-based line on which the trimmed match starts in the file, appended to `error: <path>: old_text not found`. (decision: D2, round 1) (constraint: N counts newline characters in the file, not in old_text) (evidence: tools/tools.go) (source: request)
- The error kind stays file_error and the file is never edited; the trimmed match is reported, never applied. (decision: D3, round 1) (constraint: the file is byte for byte unchanged after the call) (constraint: the result does not start with `ok:`) (evidence: tools/tools.go; docs/contract/loop-v1.md) (source: request)
- Whitespace is exactly space, tab and newline as the request lists them; a carriage return is not trimmed. When the CRLF hint also applies, the trimmed-match hint follows it in the same text. (decision: D4, round 1) (constraint: the existing CRLF hint text and its conditions stay unchanged) (evidence: tools/tools.go; tools/replace_text_ambiguity_test.go) (assumption: the request lists spaces, tabs and newlines only and does not say how the two hints combine; appending the new hint after the CRLF hint is the choice made) (source: request)
- The replace_text paragraph of docs/contract/loop-v1.md states the new hint after the not-found form so the contract stays accurate. (decision: D5, round 1) (constraint: wording of the other refusals in that paragraph stays unchanged) (evidence: docs/contract/loop-v1.md) (assumption: the request names only tools/tools.go and the new test file; the contract edit keeps the documentation accurate) (source: request)

## Source comparison
- Addressed: acceptance 1 — `alpha\nbeta\ngamma\n` with old_text `  beta\n` gives the not-found error with `starting at line 2` and `without its leading and trailing whitespace`, file unchanged (scenario 1 and the new Go test).
- Addressed: acceptance 2 — `beta` on two lines with old_text ` beta ` gives the plain not-found error with no hint (scenario 2).
- Addressed: acceptance 3 — `   ` and ` zeta ` give the plain not-found error with no hint, file unchanged (scenario 3).
- Addressed: acceptance 4 — `beta ` with new_text `delta` leaves the file unchanged and the result does not start with `ok:`; the unique trimmed match also gets the hint naming line 2 (scenario 4).
- Addressed: the tests live in the new file `tools/replace_text_trimmed_match_test.go`.
- Kept: the existing CRLF hint and the plain not-found text asserted by `tools/replace_text_ambiguity_test.go`, `tools/replace_text_identical_test.go` and `tools/tools_extra_test.go`.

## Tests
- A not-found old_text whose trimmed form occurs exactly once gets the hint with the right 1-based line, kind file_error, file unchanged: new Go test in `tools/replace_text_trimmed_match_test.go` plus acceptance scenarios 1 and 4 (integration)
- An ambiguous, empty or absent trimmed text gets the plain not-found error: new Go test cases in `tools/replace_text_trimmed_match_test.go` plus acceptance scenarios 2 and 3 (integration)
- The existing not-found and CRLF behavior: the existing tests in `tools/` (existing)

## Feasibility
- none
