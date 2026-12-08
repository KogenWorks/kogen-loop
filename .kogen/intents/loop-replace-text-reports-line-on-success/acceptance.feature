Feature: replace_text names the line it changed
  This feature covers the success text of the replace_text tool, which states the 1-based line
  on which the replaced text started before the edit and the number of lines the edited file has.

  Scenario: A unique match on the third line is reported with its line. Given a file `a.txt` holding `one\ntwo\nthree\nfour\n`, replace_text is called with old_text `three` and new_text `3`
    Given loop-replace-text-reports-line-on-success: a repository file "a.txt" holds "one\ntwo\nthree\nfour\n"
    When loop-replace-text-reports-line-on-success: the model calls replace_text on "a.txt" replacing "three" with "3"
    Then loop-replace-text-reports-line-on-success: the call returns "ok: replaced 1 occurrence at line 3; file now has 4 lines"
    And loop-replace-text-reports-line-on-success: the file "a.txt" reads "one\ntwo\n3\nfour\n"

  Scenario: A multi-line old_text is reported at its first line. Given a file `b.txt` holding `a\nb\nc\nd`, replace_text is called with old_text `b\nc` and new_text `x`
    Given loop-replace-text-reports-line-on-success: a repository file "b.txt" holds "a\nb\nc\nd"
    When loop-replace-text-reports-line-on-success: the model calls replace_text on "b.txt" replacing "b\nc" with "x"
    Then loop-replace-text-reports-line-on-success: the call returns "ok: replaced 1 occurrence at line 2; file now has 3 lines"
    And loop-replace-text-reports-line-on-success: the file "b.txt" reads "a\nx\nd"

  Scenario: A replacement that adds lines changes the reported total. Given a file `c.txt` holding `x\ny\n`, replace_text is called with old_text `y` and new_text `p\nq\nr`
    Given loop-replace-text-reports-line-on-success: a repository file "c.txt" holds "x\ny\n"
    When loop-replace-text-reports-line-on-success: the model calls replace_text on "c.txt" replacing "y" with "p\nq\nr"
    Then loop-replace-text-reports-line-on-success: the call returns "ok: replaced 1 occurrence at line 2; file now has 4 lines"
    And loop-replace-text-reports-line-on-success: the file "c.txt" reads "x\np\nq\nr\n"
