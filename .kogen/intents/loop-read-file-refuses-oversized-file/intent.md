# Refuse read_file on a file larger than 4 MiB

Slug: loop-read-file-refuses-oversized-file
Model: not applicable — the change is a pure function of one call: the path argument and the size of the file it names; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-read-file-refuses-oversized-file/acceptance.feature
- features/steps/loop-read-file-refuses-oversized-file__steps.js
- features/steps/loop-read-file-refuses-oversized-file__driver/main.go

The `read_file` handler (`Tools.readFile` in `tools/tools.go`) today reads the whole file before numbering and cutting the output, so a huge log or binary dump is loaded fully into memory on every call. After the path checks (a missing file, a folder, a path outside the root and other file errors) and before the file content is read, the handler looks at the file's size. When the size is greater than 4194304 bytes it returns the text `error: file too large to read: <path> is <size> bytes; the limit is 4194304 bytes`, where `<path>` is the path argument exactly as given and `<size>` is the decimal byte size. The content of an oversized file is not read. A file of exactly 4194304 bytes is read as before. The limit applies whatever line arguments are given.

Build: create the named constant `maxReadFileBytes = 4_194_304` in `tools/tools.go`. `readContained` in `tools/contain.go` already opens the file inside the root (so a missing file, a path outside the root and other open errors are reported first); after a successful open and before `io.ReadAll` it takes the size of the opened file (`f.Stat()`) and, for a regular file larger than the constant, returns an error value carrying the size instead of reading. `readFile` turns that error into the text above with `failed(api.ToolErrorFile, ...)`. Create `tools/read_file_too_large_test.go` using the helpers of `tools/read_file_binary_test.go` (sparse or repeated-byte files made in a temporary root). No setting is added and the tool definition text is not changed.

## Decisions
- The refusal text is exactly `error: file too large to read: <path> is <size> bytes; the limit is 4194304 bytes`, with `<path>` the path argument as given and `<size>` the decimal byte size; the limit is a named constant in `tools/tools.go`, not a setting. (constraint: the content of an oversized file is not read) (evidence: tools/tools.go; tools/contain.go) (source: request)
- The size check is made on the already opened file after the existing open errors are decided, so a missing path keeps `error: <path> does not exist`, a folder keeps its folder error and a path outside the root keeps its refusal; the check happens before `io.ReadAll`. (constraint: no existence, folder or containment error is replaced by the too-large text) (evidence: tools/tools.go; tools/contain.go; tools/read_file_binary_test.go) (source: request)
- The comparison is strictly greater than 4194304: a file of exactly 4194304 bytes is read as before and 4194305 bytes is refused, with or without `start_line`/`end_line`. (evidence: tools/tools.go) (source: request)
- The refusal is a tool failure of kind `api.ToolErrorFile` (no MalformedClass); the request names only the text. (evidence: api/api.go; tools/tools.go) (assumption: that no error kind is prescribed beyond the text; the existing generic file-error kind is used) (source: request)
- The size check applies before the binary-file and empty-file notices, so an oversized binary file is refused as too large rather than named as binary. (evidence: tools/tools.go; tools/read_file_binary_test.go) (assumption: that the too-large refusal takes precedence over the binary notice, since the content is never read) (source: request)
- Whether the content was read cannot be observed through the returned text; the acceptance proves the text, the boundary, the line-range independence and the precedence of the not-found error, and the Build is required by this Intent to check the size before `io.ReadAll`. (assumption: no acceptance scenario can observe memory use; the order of size check and read is a stated Build requirement reviewed in code) (source: request)
- The refusal text is exactly `error: file too large to read: <path> is <size> bytes; the limit is 4194304 bytes` with path as given; limit is a named constant in tools/tools.go, not a setting. (decision: D1, round 1) (constraint: the content of an oversized file is not read) (evidence: tools/tools.go; tools/contain.go) (source: request)
- The size check is made on the opened file after existing open errors are decided, before io.ReadAll, so missing, folder and outside-root errors keep precedence. (decision: D2, round 1) (constraint: no existence, folder or containment error is replaced by the too-large text) (evidence: tools/tools.go; tools/contain.go; tools/read_file_binary_test.go) (source: request)
- Comparison is strictly greater than 4194304, independent of line arguments. (decision: D3, round 1) (evidence: tools/tools.go) (source: request)
- The refusal is a tool failure of kind api.ToolErrorFile with no MalformedClass. (decision: D4, round 1) (evidence: api/api.go; tools/tools.go) (assumption: The request prescribes only the text; the generic file-error kind is assumed.) (source: request)
- The too-large refusal takes precedence over the binary-file and empty-file notices. (decision: D5, round 1) (evidence: tools/tools.go; tools/read_file_binary_test.go) (assumption: Assumed precedence, since the content is never read.) (source: request)
- Not reading the content cannot be observed through returned text; acceptance proves text, boundary, line-range independence and not-found precedence, and the Build requirement is reviewed in code. (decision: D6, round 1) (assumption: No acceptance scenario observes memory use.) (source: request)

## Source comparison
- Addressed: `big.txt` of exactly 4194305 bytes read with no line arguments returns exactly `error: file too large to read: big.txt is 4194305 bytes; the limit is 4194304 bytes` (scenario 1).
- Addressed: the same file read with start_line 1 and end_line 3 returns the same text (scenario 2), rejecting an implementation that limits only calls without a line range.
- Addressed: `at.txt`, the line `first`, a newline and 4194298 letters a (exactly 4194304 bytes), read with end_line 1 returns exactly `1\tfirst` (scenario 3); this is true on the unchanged tree and guards against refusing at the limit.
- Addressed: reading `missing.txt`, which does not exist, returns `error: missing.txt does not exist` and not text containing `too large` (scenario 4); true on the unchanged tree, guards against checking size before existence.
- Addressed: the named byte-limit constant in `tools/tools.go` and the new test file `tools/read_file_too_large_test.go`.

## Tests
- A file larger than 4194304 bytes is refused with the exact text, with and without line arguments: new Go test in `tools/read_file_too_large_test.go` plus acceptance scenarios 1 and 2 (integration)
- A file of exactly 4194304 bytes is still read: new Go test case in `tools/read_file_too_large_test.go` and acceptance scenario 3 (integration)
- A missing path keeps its not-found error: new Go test case in `tools/read_file_too_large_test.go`, acceptance scenario 4 and the existing tests in `tools/read_file_binary_test.go` and `tools/read_contain_test.go` (integration)
- Binary, empty and range behavior of smaller files is unchanged: the existing `TestReadFileNamesBinaryFiles` in `tools/read_file_binary_test.go` (existing)

## Feasibility
- none
