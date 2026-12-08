Feature: replace_text edits part of a file instead of rewriting it
  This feature covers the generic replace_text tool: it replaces the single occurrence of
  an old text in an existing file, shares write_file's path resolution and protected
  baseline, and refuses a missing or repeated old text without touching the file.

  Scenario: A model asks to replace one unique line in a three-line file
    Given loop-replace-text-in-file-tool: a repository file "notes.txt" holds "alpha\nbeta\ngamma\n"
    When loop-replace-text-in-file-tool: the model calls replace_text on "notes.txt" replacing "beta" with "delta"
    Then loop-replace-text-in-file-tool: the call returns "ok"
    And loop-replace-text-in-file-tool: the file "notes.txt" reads "alpha\ndelta\ngamma\n"
    And loop-replace-text-in-file-tool: the repository holds no other file than "notes.txt"

  Scenario: A model asks to replace text that appears twice in a file
    Given loop-replace-text-in-file-tool: a repository file "dup.txt" holds "same\nother\nsame\n"
    When loop-replace-text-in-file-tool: the model calls replace_text on "dup.txt" replacing "same" with "changed"
    Then loop-replace-text-in-file-tool: the call fails with a file error whose text contains "ambiguous"
    And loop-replace-text-in-file-tool: the file "dup.txt" is byte identical to how it started
    And loop-replace-text-in-file-tool: the file "dup.txt" reads "same\nother\nsame\n"

  Scenario: A model asks to replace text that does not appear in the file
    Given loop-replace-text-in-file-tool: a repository file "plain.txt" holds "one\ntwo\n"
    When loop-replace-text-in-file-tool: the model calls replace_text on "plain.txt" replacing "three" with "four"
    Then loop-replace-text-in-file-tool: the call fails with a file error whose text contains "not found"
    And loop-replace-text-in-file-tool: the file "plain.txt" reads "one\ntwo\n"
    And loop-replace-text-in-file-tool: the repository holds no other file than "plain.txt"

  Scenario: A model asks to replace text in a file that is part of the protected acceptance baseline
    Given loop-replace-text-in-file-tool: a repository file "checks/accept.txt" holds "keep\nthis\n"
    And loop-replace-text-in-file-tool: the file "checks/accept.txt" is part of the approved acceptance baseline
    When loop-replace-text-in-file-tool: the model calls replace_text on "checks/accept.txt" replacing "keep" with "lost"
    Then loop-replace-text-in-file-tool: the call is refused with "refused: checks/accept.txt is part of the approved acceptance baseline"
    And loop-replace-text-in-file-tool: the file "checks/accept.txt" reads "keep\nthis\n"
    And loop-replace-text-in-file-tool: the repository holds no other file than "checks/accept.txt"
