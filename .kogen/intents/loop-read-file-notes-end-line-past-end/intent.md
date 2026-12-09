# Make read_file say when end_line is past the end

Slug: loop-read-file-notes-end-line-past-end
Model: not applicable — one read_file call is a pure function of its arguments and the file it reads; no state is kept between calls
Acceptance:
- .kogen/intents/loop-read-file-notes-end-line-past-end/acceptance.feature
- features/steps/loop-read-file-notes-end-line-past-end__steps.js
- features/steps/loop-read-file-notes-end-line-past-end__driver/main.go

The read_file tool (`Tools.readFile` in `tools/tools.go`) already answers a `start_line` past the last line with `(start_line <start> is past the end of <path>; line count: <N>)`, but says nothing when only `end_line` is past the last line, so a model cannot tell that it has seen the whole file and spends extra turns asking for more. When `end_line` is greater than the file's line count and the file has at least one line in range, the numbered lines are now followed, on a new final line, by `(end_line <N> is past the end of <path>; line count: <M>)`, where `<N>` is the requested `end_line`, `<path>` is the path exactly as the caller wrote it and `<M>` is the file's line count (a final newline ends the last line, as for the start_line note). A read whose `end_line` is at or before the last line returns only numbered lines, as today. A read whose `start_line` is past the end keeps exactly its existing start_line message, with no end_line note added.

Nothing else changes: argument errors, `(empty file)`, the binary notice, the too-large refusal and the tool definition are as before. The new tests live in a new file, `tools/read_file_end_past_end_test.go`.

## Decisions
- When `end_line` is greater than the file's line count and the file has at least one line in range, the result is the numbered lines followed on a new final line by `(end_line <N> is past the end of <path>; line count: <M>)`; a read with `end_line` at or before the last line returns only numbered lines. (constraint: `<N>` is the requested end_line, printed as the integer value read_file already decodes, so an integer beyond int64 prints as 9223372036854775807 as the start_line note does) (constraint: `<path>` is the path exactly as the caller wrote it, with no normalisation) (constraint: the result is not an error: error kind and malformed class stay empty) (evidence: tools/tools.go; tools/tools_extra_test.go) (source: request)
- A read whose `start_line` is past the end of the file keeps exactly its existing message, with no end_line note, even when `end_line` is also past the end. (decision: D2, round 1) (constraint: the start_line check stays first) (evidence: tools/tools.go; tools/tools_extra_test.go) (source: request)
- The empty-file text `(empty file)`, the binary notice, the too-large refusal and the argument refusals are unchanged: the note applies only to the numbered-lines branch, so a zero-byte file with `end_line` 5 still returns `(empty file)`. (decision: D3, round 1) (evidence: tools/tools.go; tools/tools_extra_test.go) (assumption: the request's condition that the file has at least one line in range is read as the numbered-lines branch, which a non-empty file not caught by the start_line check always reaches) (source: request)
- Existing expectations that read past the last line with an `end_line` now carry the note and are updated, not kept: the golden call `read_file {"path":"a.txt","end_line":123456789012345678901234567890}` of `tools/testdata/tools_golden.json` (replayed by `TestToolsMatchTheElixirResults` in `tools/tools_test.go`) and the `end_line` 35 read of a one-line file in `tools/cut_output_test.go`; the contract sentence on read_file line ranges in `docs/contract/loop-v1.md` gains the new note. The Build finds any other affected expectation by running `go test ./tools ./contract ./conformance`. (decision: D4, round 1) (evidence: tools/tools_test.go; tools/testdata/tools_golden.json; tools/cut_output_test.go; docs/contract/loop-v1.md) (assumption: only these places pin a read past the last line with an end_line; a scratch search of the Go, JSON and JS sources for end_line found no others) (source: request)
- Acceptance seeds a temporary workspace and calls the real `tools.Tools` read_file through a small Go driver, like the sibling read_file acceptance. (decision: D5, round 1) (evidence: features/steps/loop-read-file-refuses-start-line-below-one__steps.js; features/steps/loop-read-file-refuses-start-line-below-one__driver/main.go) (assumption: a scratch run of the driver and steps against a patched copy passed the four scenarios and each control failed as intended; Kogen readiness is authoritative) (source: request)
- When end_line is greater than the file's line count and the file has at least one line in range, read_file appends on a new final line `(end_line N is past the end of PATH; line count: M)`; end_line at or before the last line adds no note; a start_line past the end keeps only its existing message. (decision: D1, round 1) (constraint: N is the requested end_line as decoded (int64-clamped like the start_line note)) (constraint: PATH exactly as the caller wrote it) (constraint: not an error: error kind and malformed class stay empty) (evidence: tools/tools.go; tools/tools_extra_test.go; tools/tools_test.go; tools/cut_output_test.go; tools/testdata/tools_golden.json) (assumption: Existing expectations (golden end_line beyond int64, cut_output_test end_line 35) must be updated by Build; a scratch run (not Kogen evidence) passed the four scenarios with a patched copy and failed each of five wrong variants.) (source: request)

## Source comparison
- Addressed: request acceptance 1 (3-line file, end_line 10: three numbered lines then `(end_line 10 is past the end of notes.txt; line count: 3)`) is scenario 1.
- Addressed: request acceptance 2 (start_line 2, end_line 50, 4-line file: lines 2 to 4 then the note with line count 4) is scenario 2.
- Addressed: request acceptance 3 (end_line equals the last line: exactly the numbered lines, no note) is scenario 3.
- Addressed: request acceptance 4 (start_line 9 and end_line past the end: exactly `(start_line 9 is past the end of notes.txt; line count: 3)`) is scenario 4.
- Addressed: the request's new test file `tools/read_file_end_past_end_test.go` is listed under Tests.
- Kept: reads inside the file, start_line past the end, `(empty file)`, the binary notice and all argument errors.

## Tests
- A read with end_line past the last line ends with the end_line note, keeps its start_line range, and names the path as written and the file's line count: the scenarios 1 and 2 of the acceptance (scenario)
- A read whose end_line equals the last line, or is before it, adds no note, and a read whose start_line is past the end keeps only its start_line message: scenarios 3 and 4 of the acceptance (scenario)
- The same four rules through `Tools.RunClassified` with empty error kind and malformed class, plus a read with only end_line past the end and a file without a final newline: add `tools/read_file_end_past_end_test.go` (unit)
- The golden read with an end_line beyond int64 and the one-line cut-output read with end_line 35 expect the note: update `tools/testdata/tools_golden.json` handling in `tools/tools_test.go` and `tools/cut_output_test.go` (existing)
- Errors, `(empty file)`, the binary notice, the too-large refusal and reads within the file keep their results: the existing tools tests (existing)

## Feasibility
- none
