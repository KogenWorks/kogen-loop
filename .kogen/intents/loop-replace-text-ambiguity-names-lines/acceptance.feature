Feature: replace_text names the matching lines when old_text is ambiguous
  This feature covers the replace_text tool refusing a repeated old_text by stating how
  many times it occurs and on which lines the first occurrences start, and refusing an
  empty old_text, in each case leaving the file untouched.

  Scenario: A file holds the line `x = 1` on lines 2 and 5 and replace_text is called with old_text `x = 1`
    Given loop-replace-text-ambiguity-names-lines: a repository file "dup.txt" holds "a\nx = 1\nb\nc\nx = 1\n"
    When loop-replace-text-ambiguity-names-lines: the model calls replace_text on "dup.txt" replacing "x = 1" with "x = 2"
    Then loop-replace-text-ambiguity-names-lines: the call fails with a file error stating the count 2 and listing exactly the line numbers "2, 5"
    And loop-replace-text-ambiguity-names-lines: the call fails with a file error whose text contains "ambiguous"
    And loop-replace-text-ambiguity-names-lines: the file "dup.txt" is byte identical to how it started
    And loop-replace-text-ambiguity-names-lines: the file "dup.txt" reads "a\nx = 1\nb\nc\nx = 1\n"

  Scenario: A file holds seven separate lines each containing `foo` and replace_text is called with old_text `foo`
    Given loop-replace-text-ambiguity-names-lines: a repository file "many.txt" holds "foo\nfoo\nfoo\nfoo\nfoo\nfoo\nfoo\n"
    When loop-replace-text-ambiguity-names-lines: the model calls replace_text on "many.txt" replacing "foo" with "bar"
    Then loop-replace-text-ambiguity-names-lines: the call fails with a file error stating the count 7 and listing exactly the line numbers "1, 2, 3, 4, 5"
    And loop-replace-text-ambiguity-names-lines: the error text says more occurrences exist
    And loop-replace-text-ambiguity-names-lines: the file "many.txt" is byte identical to how it started

  Scenario: An existing empty file is given to replace_text with an empty old_text and new_text `hello`
    Given loop-replace-text-ambiguity-names-lines: a repository file "empty.txt" holds ""
    When loop-replace-text-ambiguity-names-lines: the model calls replace_text on "empty.txt" replacing "" with "hello"
    Then loop-replace-text-ambiguity-names-lines: the call fails with a file error whose text contains "old_text must not be empty"
    And loop-replace-text-ambiguity-names-lines: the file "empty.txt" reads ""

  Scenario: A file holds `x = 1` once and replace_text is called with old_text `x = 1` and new_text `x = 2`
    Given loop-replace-text-ambiguity-names-lines: a repository file "once.txt" holds "a\nx = 1\nb\n"
    When loop-replace-text-ambiguity-names-lines: the model calls replace_text on "once.txt" replacing "x = 1" with "x = 2"
    Then loop-replace-text-ambiguity-names-lines: the call returns "ok"
    And loop-replace-text-ambiguity-names-lines: the file "once.txt" reads "a\nx = 2\nb\n"
