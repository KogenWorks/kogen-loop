Feature: write_file and replace_text refuse an empty path
  This feature covers the path argument of the write_file and replace_text tools: the empty string is refused with a message that says the path is empty, while a new path with a folder part and a whitespace-only name keep their ordinary outcomes.

  Scenario: Calling write_file with path set to an empty string and content `x` in a workspace
    Given loop-write-tools-refuse-empty-path: a workspace file "keep.txt" holding "k"
    When loop-write-tools-refuse-empty-path: the model calls write_file with path "" and content "x"
    Then loop-write-tools-refuse-empty-path: the result text is "error: path is empty; give the file to write"
    And loop-write-tools-refuse-empty-path: the error kind is "file_error"
    And loop-write-tools-refuse-empty-path: the workspace listing is exactly "keep.txt"
    And loop-write-tools-refuse-empty-path: the workspace file "keep.txt" holds "k"

  Scenario: Calling replace_text with path set to an empty string, old_text `a` and new_text `b`
    Given loop-write-tools-refuse-empty-path: a workspace file "keep.txt" holding "a"
    When loop-write-tools-refuse-empty-path: the model calls replace_text with path "", old_text "a" and new_text "b"
    Then loop-write-tools-refuse-empty-path: the result text is "error: path is empty; give the file to write"
    And loop-write-tools-refuse-empty-path: the error kind is "file_error"
    And loop-write-tools-refuse-empty-path: the workspace listing is exactly "keep.txt"
    And loop-write-tools-refuse-empty-path: the workspace file "keep.txt" holds "a"

  Scenario: Calling write_file with path `notes/a.txt` and content `hi` when the folder notes does not exist yet
    When loop-write-tools-refuse-empty-path: the model calls write_file with path "notes/a.txt" and content "hi"
    Then loop-write-tools-refuse-empty-path: the result text is "ok: created notes/a.txt (2 bytes)"
    And loop-write-tools-refuse-empty-path: the workspace file "notes/a.txt" holds "hi"

  Scenario: Calling write_file with path set to a single space and content `x`
    When loop-write-tools-refuse-empty-path: the model calls write_file with path " " and content "x"
    Then loop-write-tools-refuse-empty-path: the result text does not contain "path is empty"
    And loop-write-tools-refuse-empty-path: the workspace file " " holds "x"
