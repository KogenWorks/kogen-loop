Feature: replace_text reports a missing file as not found
  This feature covers the replace_text tool when its target file is absent: it answers the way read_file does, with a does-not-exist text and the not-found error kind, and creates nothing. An existing file with an absent old_text keeps its own mismatch refusal.

  Scenario: Replacing text in a file that does not exist in the workspace is refused with a clear message
    When loop-replace-text-missing-file-not-found: the model calls replace_text on "nope.txt" replacing "alpha" with "beta"
    Then loop-replace-text-missing-file-not-found: the result text is "error: nope.txt does not exist"
    And loop-replace-text-missing-file-not-found: the workspace has no entry "nope.txt"

  Scenario: A missing-file replacement carries the not-found error kind
    When loop-replace-text-missing-file-not-found: the model calls replace_text on "nope.txt" replacing "alpha" with "beta"
    Then loop-replace-text-missing-file-not-found: the error kind is "not_found"

  Scenario: A missing file is reported as missing even when old_text is something that would otherwise be found
    Given loop-replace-text-missing-file-not-found: a workspace file "other.md" holding "alpha\n"
    When loop-replace-text-missing-file-not-found: the model calls replace_text on "notes/todo.md" replacing "alpha" with "beta"
    Then loop-replace-text-missing-file-not-found: the result text is "error: notes/todo.md does not exist"
    And loop-replace-text-missing-file-not-found: the workspace has no entry "notes"

  Scenario: An existing file whose old_text is absent keeps reporting the text mismatch rather than a missing file
    Given loop-replace-text-missing-file-not-found: a workspace file "doc.txt" holding "hello\n"
    When loop-replace-text-missing-file-not-found: the model calls replace_text on "doc.txt" replacing "absent" with "x"
    Then loop-replace-text-missing-file-not-found: the result text is "error: doc.txt: old_text not found"
    And loop-replace-text-missing-file-not-found: the error kind is "file_error"
    And loop-replace-text-missing-file-not-found: the workspace file "doc.txt" still holds "hello\n"
