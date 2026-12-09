Feature: read_file refuses a start_line below one
  This feature covers the start_line argument of the read_file tool: a value below 1 is refused with a message that gives the value, before the file is read, while a start_line of 1 still reads.

  Scenario: A zero start_line is refused. Given a file a.txt with three lines, read_file is called with start_line 0
    Given loop-read-file-refuses-start-line-below-one: a workspace file "a.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-refuses-start-line-below-one: the model calls read_file on "a.txt" with start_line 0
    Then loop-read-file-refuses-start-line-below-one: the result text is "error: start_line must be at least 1, got 0"
    And loop-read-file-refuses-start-line-below-one: the malformed class is "wrong_argument_type"
    And loop-read-file-refuses-start-line-below-one: the error kind is ""

  Scenario: A negative start_line is refused with its value. read_file is called on a.txt with start_line -5 and end_line 2
    Given loop-read-file-refuses-start-line-below-one: a workspace file "a.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-refuses-start-line-below-one: the model calls read_file on "a.txt" with start_line -5 and end_line 2
    Then loop-read-file-refuses-start-line-below-one: the result text is "error: start_line must be at least 1, got -5"
    And loop-read-file-refuses-start-line-below-one: the malformed class is "wrong_argument_type"

  Scenario: A refused start_line does not depend on the file existing. read_file is called on a path that does not exist with start_line 0
    When loop-read-file-refuses-start-line-below-one: the model calls read_file on "missing.txt" with start_line 0
    Then loop-read-file-refuses-start-line-below-one: the result text is "error: start_line must be at least 1, got 0"
    And loop-read-file-refuses-start-line-below-one: the malformed class is "wrong_argument_type"
    And loop-read-file-refuses-start-line-below-one: the error kind is ""

  Scenario: A start_line of 1 still reads. read_file is called on a.txt with start_line 1 and end_line 2
    Given loop-read-file-refuses-start-line-below-one: a workspace file "a.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-refuses-start-line-below-one: the model calls read_file on "a.txt" with start_line 1 and end_line 2
    Then loop-read-file-refuses-start-line-below-one: the result text is "1\tone\n2\ttwo"
    And loop-read-file-refuses-start-line-below-one: the malformed class is ""
    And loop-read-file-refuses-start-line-below-one: the error kind is ""
