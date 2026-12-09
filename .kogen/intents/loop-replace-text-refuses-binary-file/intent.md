# Refuse replace_text on a binary file

Slug: loop-replace-text-refuses-binary-file
Model: not applicable — the change is a pure function of one call: its arguments and the bytes of the file the path names; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-refuses-binary-file/acceptance.feature
- features/steps/loop-replace-text-refuses-binary-file__steps.js
- features/steps/loop-replace-text-refuses-binary-file__driver/main.go

The `replace_text` tool (`Tools.replaceText` in `tools/tools.go`) reads the target file and rewrites it with one occurrence of `old_text` swapped, even when the file is binary, while `read_file` already treats a file that contains a NUL byte or is not valid UTF-8 as binary. Right after `replaceText` has read the file successfully (after the empty `old_text` check, the destination checks and the existing read-error handling) and before it counts occurrences or writes anything, it now refuses such a file. The refusal is the file-class error (`api.ToolErrorFile`, error kind `file_error`) with the text `error: <path>: binary file (contains a NUL byte or is not valid UTF-8); not edited`, `<path>` being the path argument as the caller wrote it. The file is left byte for byte unchanged. Because the check comes before counting, a binary file gets this refusal even when `old_text` does not occur in it. A valid UTF-8 text file with non-ASCII characters is not binary and is edited as before. Nothing is removed or replaced; no setting is added and the tool definition text is unchanged.

Build: in `Tools.replaceText`, directly after the `if err != nil { return failed(api.ToolErrorFile, "error: "+path+": "+reason(err)) }` that follows `os.ReadFile(abs)` and before `content := string(data)`, add `if slices.Contains(data, 0) || !utf8.Valid(data) { return failed(api.ToolErrorFile, "error: "+path+": binary file (contains a NUL byte or is not valid UTF-8); not edited") }` (the same test `readFile` uses; `slices` and `utf8` are already imported). Create `tools/replace_text_binary_test.go` using the helpers `write` and `newTools` of `tools/helper_test.go` (see `tools/replace_text_empty_old_text_first_test.go`). Add one sentence to the `replace_text` paragraph of `docs/contract/loop-v1.md` stating the refusal, its text, kind and that the file is left unchanged.

## Decisions
- The binary test is the one `read_file` uses: the file contains a NUL byte or is not valid UTF-8 (`slices.Contains(data, 0) || !utf8.Valid(data)`). (constraint: same definition of binary as read_file) (evidence: tools/tools.go) (source: request)
- The check is made right after the successful read and the read-error handling in `replaceText`, after the empty `old_text` check, and before occurrences are counted or anything is written; a missing file therefore keeps `error: <path> does not exist` with the not-found kind. (constraint: the binary file is never written) (evidence: tools/tools.go; tools/replace_text_empty_old_text_first_test.go) (source: request)
- The refusal is `failed(api.ToolErrorFile, "error: <path>: binary file (contains a NUL byte or is not valid UTF-8); not edited")`, path as given; error kind `file_error`; no setting is added. (evidence: tools/tools.go) (source: request)
- Because the check precedes counting, a binary file with an `old_text` that does not occur gets the binary refusal and not `old_text not found`. (evidence: tools/tools.go) (source: request)
- A valid UTF-8 file with non-ASCII characters (`héllo wörld`) is not binary: it is edited and returns `ok: replaced 1 occurrence at line 1; file now has 1 lines` (the existing success text), leaving `héllo there`. (evidence: tools/tools.go) (source: request)
- The contract document `docs/contract/loop-v1.md` gets one sentence for the new refusal, as earlier replace_text refusals did.  (evidence: docs/contract/loop-v1.md) (assumption: documenting the refusal in the caller contract follows the repository's convention for each replace_text refusal; the request does not mention the document) (source: request)

## Source comparison
- Addressed: scenario 1 — `blob.bin` holding bytes `ab\x00cd`, replaced `cd` with `xy`, fails with exactly `error: blob.bin: binary file (contains a NUL byte or is not valid UTF-8); not edited`, kind `file_error`, bytes unchanged (rejects a build that performs the replacement).
- Addressed: scenario 2 — `latte.txt` holding bytes `caf\xe9 latte` (invalid UTF-8), replaced `latte` with `mocha`, fails with the binary text naming `latte.txt`, bytes unchanged (rejects a NUL-only check).
- Addressed: scenario 3 — `blob.bin` holding `ab\x00cd`, old_text `zzz`, fails with the binary text and not `old_text not found` (rejects a check made after counting).
- Addressed: scenario 4 — `note.txt` containing `héllo wörld`, replaced `wörld` with `there`, returns text starting `ok: replaced 1 occurrence at line 1` and the file reads `héllo there` (true on the unchanged tree; rejects treating non-ASCII as binary).

## Tests
- A file with a NUL byte or invalid UTF-8 is refused with the exact text and kind and left unchanged, also when old_text does not occur: new Go test in `tools/replace_text_binary_test.go` plus acceptance scenarios 1, 2 and 3 (integration)
- A valid UTF-8 file with non-ASCII characters is still edited: new Go test case in `tools/replace_text_binary_test.go` and acceptance scenario 4 (integration)
- Other replace_text behavior (empty old_text first, missing file, ambiguity, identical text, trimmed match, oversized file): the existing tests in `tools/replace_text_*_test.go` (existing)

## Feasibility
- none
