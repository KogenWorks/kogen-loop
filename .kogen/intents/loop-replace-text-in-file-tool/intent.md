# Add a replace_text tool that edits part of a file

Slug: loop-replace-text-in-file-tool
Model: not applicable — the tool is a stateless function of its arguments and the file it edits; it keeps no state between calls
Acceptance:
- .kogen/intents/loop-replace-text-in-file-tool/acceptance.feature
- features/steps/loop-replace-text-in-file-tool__steps.js
- features/steps/loop-replace-text-in-file-tool__driver/main.go

The generic tools let a model change a file only by sending its whole content through `write_file`, so every small edit re-emits the entire file, which lengthens Build turns and risks dropping unrelated lines. This change adds a generic tool named `replace_text` that edits part of a file.

`replace_text` takes a path, an old text and a new text, and replaces the single occurrence of the old text in an existing file. The rest of the file stays byte for byte as it was. A successful call returns `ok`. It goes through the same path resolution, protected-baseline refusal and atomic write that `write_file` uses (`Tools.writeFile` in `tools/tools.go`). When the old text is missing from the file or occurs more than once, the call fails with a file error and the file is left byte for byte unchanged. The ambiguous error names that the text is ambiguous; the missing error says the text was not found.

The tool name is added to the generic names (`Names()` in `tools/defs.go`) and its model-facing definition to `Definition` in `tools/defs.go`; the tool itself lives in `tools/tools.go`. Nothing existing is replaced or removed: `write_file` keeps its behavior.

Tool contract, as the acceptance drives it:
- Name `replace_text`. Three required string arguments: the path, the old text and the new text (spellings are a Decision below).
- Success: text `ok`, no error kind.
- Old text absent or occurring more than once: an error text starting `error: <path>: ` that says the old text was not found, or that it is ambiguous, error kind `file_error` (`api.ToolErrorFile`), file untouched. A file that does not exist is also a `file_error` (`error: <path>: <reason>`) and is not created.
- Protected file: the same `refused: <rel> is part of the approved acceptance baseline` text and `protected` kind as `write_file`, before any change.
- The protected-baseline refusal and path resolution are shared with `write_file` (one helper used by both) so the two cannot drift; `write_file` results are unchanged.

## Decisions
- The tool is named `replace_text`. The request names the three inputs (a path, an old text, a new text) but not their argument spellings; the builder spells them in the existing snake_case style, `path` plus one argument whose name contains `old` and one whose name contains `new` (for example old_text and new_text), and lists them as required in the definition. The acceptance driver reads the spellings from the tool's definition by those words rather than hard-coding them. (constraint: exactly one parameter name contains `old` and exactly one contains `new`) (evidence: tools/defs.go; tools/tools.go) (assumption: the argument spellings are the builder's choice and any snake_case names meeting the constraint are acceptable to the user) (source: request)
- A successful call returns the text `ok`, exactly as `write_file` does. (evidence: tools/tools.go) (source: request)
- `replace_text` replaces the single occurrence of the old text; if the old text occurs more than once the call fails with a file error whose text says the text is ambiguous, and the file stays byte for byte unchanged (no occurrence, including the first, is replaced). (source: request)
- If the old text does not occur in the file the call fails with a file error whose text says the text was not found, the file stays byte for byte unchanged, and nothing is appended or created. (source: request)
- "File error" means the existing error kind `file_error` (`api.ToolErrorFile`) with text starting `error: <path>: `, the same shape `write_file` gives for file failures. (evidence: tools/tools.go) (source: request)
- `replace_text` goes through the same path resolution, protected-baseline refusal and atomic write as `write_file`: the resolution and protected checks are factored out of `Tools.writeFile` into one helper that both call, and the final write is the existing atomic `writeFile` (temporary sibling plus rename). A protected file is refused with the same `refused: ...` text and `protected` kind before the file is read or changed. (evidence: tools/tools.go; tools/protected_write_test.go) (source: request)
- `replace_text` only edits an existing file: a missing file is a file error and is not created; it does not create folders. (evidence: tools/tools.go) (assumption: a missing file is a file error rather than being created, since the request says it replaces text in an existing file) (source: request)
- No setting, flag or environment variable is added, and no footprint rule is added for the new tool (an unknown tool name already counts as a barrier for concurrent calls). (evidence: tools/footprint.go) (source: request)
- Behavior for an empty old text is not specified by the request and is left to the natural result of counting occurrences. (assumption: no special handling of an empty old text is wanted) (source: request)
- replace_text is a new generic tool with required string arguments path, old_text, new_text; success returns ok; missing or repeated old_text is a file_error leaving the file unchanged; protected files get write_file's refusal; path resolution and the protected check are shared with write_file via one helper and the final write is the existing atomic writeFile (decision: D1, round 1) (constraint: write_file behavior unchanged) (constraint: no setting or flag added) (evidence: tools/tools.go; tools/defs.go; tools/protected_write_test.go; tools/footprint.go) (assumption: Argument spellings old_text/new_text are not stated by the request; the acceptance driver discovers them from the tool definition. Ran a scratch copy of the driver against the correct and six wrong overlays only manually, not through the cucumber runner.) (source: request)

## Source comparison
- Addressed: create generic tool `replace_text` in tools/tools.go; add its name to the generic names and its definition in tools/defs.go (request; Tests lines 1 and 5).
- Addressed: takes path, old text, new text; replaces the single occurrence; returns `ok` (acceptance scenario "A model asks to replace one unique line in a three-line file").
- Addressed: ambiguous (occurs twice) is a file error naming ambiguity, file byte identical, first occurrence unchanged (scenario "A model asks to replace text that appears twice in a file").
- Addressed: not found is a file error saying not found, file unchanged, nothing appended or created (scenario "A model asks to replace text that does not appear in the file").
- Addressed: protected baseline file is refused with the same refusal as `write_file`, content kept (scenario "A model asks to replace text in a file that is part of the protected acceptance baseline").
- Omitted by the request: argument spellings (builder's choice, see Decisions), behavior for an empty old text, a footprint rule.
- Conflicting or superseded: none.

## Tests
- A unique old text is replaced, the other lines stay byte identical, the call returns ok: scenario "A model asks to replace one unique line in a three-line file" running the replace_text tool through `Tools.RunClassified` (scenario)
- An old text that occurs twice gives a file error naming ambiguity and leaves the file and its first occurrence unchanged: scenario "A model asks to replace text that appears twice in a file" (scenario)
- An old text that is absent gives a file error saying not found and leaves the file unchanged with no other file created: scenario "A model asks to replace text that does not appear in the file" (scenario)
- A protected baseline file is refused with write_file's refusal and keeps its content: scenario "A model asks to replace text in a file that is part of the protected acceptance baseline" (scenario)
- The replace_text definition is listed among the generic names and has the model-facing definition: extend `genericNames` and `testdata/defs_golden.json` in `tools/defs_test.go` so `TestGenericDefinitionsMatchTheGolden` covers it (unit)
- write_file behavior, including its protected-write destinations, stays as it is after the shared helper is factored out: the existing `tools/protected_write_test.go`, `tools/write_link_parent_test.go` and `tools/tools_test.go` tests (existing)

## Feasibility
- none
