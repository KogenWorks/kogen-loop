Feature: read_file says when end_line is past the end of the file
  This feature covers the read_file tool noting, after the numbered lines, that a requested
  end_line lies past the last line of the file, so a model can tell it has seen the whole file,
  while reads that stay inside the file and reads whose start_line is past the end keep their results.

  Scenario: A read of a 3-line file with end_line 10 names the overshoot
    Given loop-read-file-notes-end-line-past-end: a workspace file "notes.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-notes-end-line-past-end: the model calls read_file on "notes.txt" with end_line 10
    Then loop-read-file-notes-end-line-past-end: the result text is exactly "1\tone\n2\ttwo\n3\tthree\n(end_line 10 is past the end of notes.txt; line count: 3)"
    And loop-read-file-notes-end-line-past-end: the error kind is ""

  Scenario: A read with start_line 2 and end_line 50 of a 4-line file keeps its range and names the overshoot
    Given loop-read-file-notes-end-line-past-end: a workspace file "notes.txt" holding "one\ntwo\nthree\nfour\n"
    When loop-read-file-notes-end-line-past-end: the model calls read_file on "notes.txt" with start_line 2 and end_line 50
    Then loop-read-file-notes-end-line-past-end: the result text is exactly "2\ttwo\n3\tthree\n4\tfour\n(end_line 50 is past the end of notes.txt; line count: 4)"
    And loop-read-file-notes-end-line-past-end: the error kind is ""

  Scenario: A read whose end_line equals the last line of the file adds no note
    Given loop-read-file-notes-end-line-past-end: a workspace file "notes.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-notes-end-line-past-end: the model calls read_file on "notes.txt" with end_line 3
    Then loop-read-file-notes-end-line-past-end: the result text is exactly "1\tone\n2\ttwo\n3\tthree"
    And loop-read-file-notes-end-line-past-end: the result text does not contain "(end_line"

  Scenario: A read whose start_line is past the end of the file with an end_line also past it keeps its existing start_line message
    Given loop-read-file-notes-end-line-past-end: a workspace file "notes.txt" holding "one\ntwo\nthree\n"
    When loop-read-file-notes-end-line-past-end: the model calls read_file on "notes.txt" with start_line 9 and end_line 20
    Then loop-read-file-notes-end-line-past-end: the result text is exactly "(start_line 9 is past the end of notes.txt; line count: 3)"
    And loop-read-file-notes-end-line-past-end: the result text does not contain "(end_line"
