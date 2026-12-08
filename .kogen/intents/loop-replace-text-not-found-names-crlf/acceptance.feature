Feature: replace_text says when a miss is only because the file uses CRLF line endings
  This feature covers the replace_text tool refusing an old_text that is absent from a file
  but would occur exactly once if the file's CRLF line endings were plain newlines, by saying
  so and naming the line, while leaving other misses and successful replacements unchanged.

  Scenario: A model asks replace_text to replace the two-line old_text "alpha\nbeta" in a file whose content is "one\r\nalpha\r\nbeta\r\nthree\r\n"
    Given loop-replace-text-not-found-names-crlf: a repository file "f.txt" holds "one\r\nalpha\r\nbeta\r\nthree\r\n"
    When loop-replace-text-not-found-names-crlf: the model calls replace_text on "f.txt" replacing "alpha\nbeta" with "X"
    Then loop-replace-text-not-found-names-crlf: the call fails with a file error whose text contains "CRLF"
    And loop-replace-text-not-found-names-crlf: the call fails with a file error whose text names line 2
    And loop-replace-text-not-found-names-crlf: the file "f.txt" is byte identical to how it started
    And loop-replace-text-not-found-names-crlf: the file "f.txt" reads "one\r\nalpha\r\nbeta\r\nthree\r\n"

  Scenario: A model asks replace_text to replace "alpha\nbeta" in a CRLF file that contains "alpha\r\ngamma\r\n" but no beta line
    Given loop-replace-text-not-found-names-crlf: a repository file "f.txt" holds "alpha\r\ngamma\r\n"
    When loop-replace-text-not-found-names-crlf: the model calls replace_text on "f.txt" replacing "alpha\nbeta" with "X"
    Then loop-replace-text-not-found-names-crlf: the call fails with a file error whose text contains "old_text not found"
    And loop-replace-text-not-found-names-crlf: the call fails with a file error whose text does not contain "CRLF"
    And loop-replace-text-not-found-names-crlf: the file "f.txt" is byte identical to how it started

  Scenario: A model asks replace_text to replace the single-line old_text "beta" with "BETA" in a file whose content is "alpha\r\nbeta\r\n"
    Given loop-replace-text-not-found-names-crlf: a repository file "f.txt" holds "alpha\r\nbeta\r\n"
    When loop-replace-text-not-found-names-crlf: the model calls replace_text on "f.txt" replacing "beta" with "BETA"
    Then loop-replace-text-not-found-names-crlf: the call returns "ok"
    And loop-replace-text-not-found-names-crlf: the file "f.txt" reads "alpha\r\nBETA\r\n"
