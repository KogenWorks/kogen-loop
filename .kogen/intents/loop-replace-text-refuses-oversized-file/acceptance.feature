Feature: replace_text refuses a file larger than the read limit
  This feature covers the replace_text tool on files around the 4194304-byte read limit: a larger file is refused with its path, size and the limit before anything is searched or changed, a file exactly at the limit is edited as before, and a missing path keeps its does-not-exist error.

  Scenario: A replace_text call on an existing file one byte over the read limit is refused
    Given loop-replace-text-refuses-oversized-file: a workspace file "big.txt" made of "alpha" followed by 4194300 bytes of the letter a
    When loop-replace-text-refuses-oversized-file: the model calls replace_text on "big.txt" replacing "alpha" with "omega"
    Then loop-replace-text-refuses-oversized-file: the result text is "error: file too large to edit: big.txt is 4194305 bytes; the limit is 4194304 bytes"
    And loop-replace-text-refuses-oversized-file: the error kind is "file_error"
    And loop-replace-text-refuses-oversized-file: the workspace file "big.txt" is unchanged

  Scenario: A replace_text call on a file exactly at the read limit containing one occurrence of old_text still succeeds
    Given loop-replace-text-refuses-oversized-file: a workspace file "at.txt" made of "alpha" followed by 4194299 bytes of the letter a
    When loop-replace-text-refuses-oversized-file: the model calls replace_text on "at.txt" replacing "alpha" with "omega"
    Then loop-replace-text-refuses-oversized-file: the result text starts with "ok: replaced 1 occurrence"
    And loop-replace-text-refuses-oversized-file: the workspace file "at.txt" is 4194304 bytes and starts with "omega"

  Scenario: A replace_text call with an oversized file and an old_text that does not occur in it is made
    Given loop-replace-text-refuses-oversized-file: a workspace file "big.txt" made of "alpha" followed by 4194300 bytes of the letter a
    When loop-replace-text-refuses-oversized-file: the model calls replace_text on "big.txt" replacing "absent" with "omega"
    Then loop-replace-text-refuses-oversized-file: the result text is "error: file too large to edit: big.txt is 4194305 bytes; the limit is 4194304 bytes"
    And loop-replace-text-refuses-oversized-file: the result text does not contain "not found"
    And loop-replace-text-refuses-oversized-file: the workspace file "big.txt" is unchanged

  Scenario: A replace_text call on a path that does not exist is made
    When loop-replace-text-refuses-oversized-file: the model calls replace_text on "missing.txt" replacing "alpha" with "omega"
    Then loop-replace-text-refuses-oversized-file: the result text is "error: missing.txt does not exist"
    And loop-replace-text-refuses-oversized-file: the error kind is "not_found"
    And loop-replace-text-refuses-oversized-file: the result text does not contain "too large"
