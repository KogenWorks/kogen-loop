Feature: replace_text refuses identical old and new text
  This feature covers the replace_text tool when old_text occurs exactly once and new_text equals old_text: the call is refused as conflicting arguments and writes nothing, while a missing old_text keeps its not-found refusal and a genuine edit still succeeds.

  Scenario: Identical text on a unique match is refused
    Given loop-replace-text-refuses-identical-text: a repository file "a.txt" holds "one\ntwo\n"
    When loop-replace-text-refuses-identical-text: the model calls replace_text on "a.txt" replacing "two" with "two"
    Then loop-replace-text-refuses-identical-text: the call returns "error: a.txt: old_text and new_text are identical; nothing to change"
    And loop-replace-text-refuses-identical-text: the call is classed as conflicting arguments
    And loop-replace-text-refuses-identical-text: the file "a.txt" reads "one\ntwo\n"

  Scenario: A refused identical edit keeps the modification time
    Given loop-replace-text-refuses-identical-text: a repository file "b.txt" holds "x\ny\n"
    And loop-replace-text-refuses-identical-text: the file "b.txt" has the modification time "2001-02-03T04:05:06Z"
    When loop-replace-text-refuses-identical-text: the model calls replace_text on "b.txt" replacing "y" with "y"
    Then loop-replace-text-refuses-identical-text: the file "b.txt" reads "x\ny\n"
    And loop-replace-text-refuses-identical-text: the file "b.txt" still has its modification time

  Scenario: A missing old text is reported as not found
    Given loop-replace-text-refuses-identical-text: a repository file "c.txt" holds "alpha\n"
    When loop-replace-text-refuses-identical-text: the model calls replace_text on "c.txt" replacing "beta" with "beta"
    Then loop-replace-text-refuses-identical-text: the call returns "error: c.txt: old_text not found"

  Scenario: A genuine edit still succeeds
    Given loop-replace-text-refuses-identical-text: a repository file "d.txt" holds "one\ntwo\n"
    When loop-replace-text-refuses-identical-text: the model calls replace_text on "d.txt" replacing "two" with "three"
    Then loop-replace-text-refuses-identical-text: the call returns "ok: replaced 1 occurrence at line 2; file now has 2 lines"
    And loop-replace-text-refuses-identical-text: the file "d.txt" reads "one\nthree\n"
