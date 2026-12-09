Feature: replace_text refuses an empty old_text before it looks at the file
  This feature covers the replace_text tool when old_text is empty: the refusal names the path as the caller wrote it and comes before any file or folder is looked at, while a non-empty old_text on a missing path keeps the does-not-exist answer.

  Scenario: A replace_text call names a path that does not exist and gives an empty old_text and any new_text
    When loop-replace-text-empty-old-text-checked-first: the model calls replace_text with path "missing.txt", old_text "" and new_text "beta"
    Then loop-replace-text-empty-old-text-checked-first: the result text is "error: missing.txt: old_text must not be empty"
    And loop-replace-text-empty-old-text-checked-first: the error kind is "file_error"
    And loop-replace-text-empty-old-text-checked-first: the workspace has no entry "missing.txt"

  Scenario: A replace_text call names an existing file and gives an empty old_text
    Given loop-replace-text-empty-old-text-checked-first: a workspace file "notes.txt" holding "alpha\nbeta\n"
    When loop-replace-text-empty-old-text-checked-first: the model calls replace_text with path "notes.txt", old_text "" and new_text "x"
    Then loop-replace-text-empty-old-text-checked-first: the result text is "error: notes.txt: old_text must not be empty"
    And loop-replace-text-empty-old-text-checked-first: the error kind is "file_error"
    And loop-replace-text-empty-old-text-checked-first: the workspace file "notes.txt" still holds "alpha\nbeta\n"

  Scenario: A replace_text call names a path that does not exist and gives a non-empty old_text
    When loop-replace-text-empty-old-text-checked-first: the model calls replace_text with path "missing.txt", old_text "alpha" and new_text "beta"
    Then loop-replace-text-empty-old-text-checked-first: the result text is "error: missing.txt does not exist"
    And loop-replace-text-empty-old-text-checked-first: the error kind is "not_found"
    And loop-replace-text-empty-old-text-checked-first: the workspace has no entry "missing.txt"

  Scenario: A replace_text call names a folder as the path and gives an empty old_text
    Given loop-replace-text-empty-old-text-checked-first: a workspace folder "docs"
    When loop-replace-text-empty-old-text-checked-first: the model calls replace_text with path "docs/", old_text "" and new_text "x"
    Then loop-replace-text-empty-old-text-checked-first: the result text is "error: docs/: old_text must not be empty"
    And loop-replace-text-empty-old-text-checked-first: the error kind is "file_error"
    And loop-replace-text-empty-old-text-checked-first: the workspace has the folder "docs" and no other entry
