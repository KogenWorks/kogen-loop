Feature: read_file refuses a file larger than 4 MiB
  This feature covers the read_file tool on files around the 4194304-byte limit: a larger file is refused with its size and is not shown, a file exactly at the limit is read as before, and a missing path keeps its not-found error.

  Scenario: A model reads a workspace file of exactly 4194305 bytes with read_file and no line arguments
    Given loop-read-file-refuses-oversized-file: a workspace file "big.txt" of 4194305 bytes of the letter a
    When loop-read-file-refuses-oversized-file: the model calls read_file on "big.txt"
    Then loop-read-file-refuses-oversized-file: the result text is "error: file too large to read: big.txt is 4194305 bytes; the limit is 4194304 bytes"

  Scenario: A model reads an oversized file with read_file and start_line 1 and end_line 3
    Given loop-read-file-refuses-oversized-file: a workspace file "big.txt" of 4194305 bytes of the letter a
    When loop-read-file-refuses-oversized-file: the model calls read_file on "big.txt" with start_line 1 and end_line 3
    Then loop-read-file-refuses-oversized-file: the result text is "error: file too large to read: big.txt is 4194305 bytes; the limit is 4194304 bytes"

  Scenario: A model reads a file at exactly the limit with read_file and end_line 1
    Given loop-read-file-refuses-oversized-file: a workspace file "at.txt" made of the line "first" followed by a newline and then 4194298 bytes of the letter a
    When loop-read-file-refuses-oversized-file: the model calls read_file on "at.txt" with end_line 1
    Then loop-read-file-refuses-oversized-file: the result text is "1\tfirst"

  Scenario: A model reads a path that does not exist, using read_file
    When loop-read-file-refuses-oversized-file: the model calls read_file on "missing.txt"
    Then loop-read-file-refuses-oversized-file: the result text is "error: missing.txt does not exist"
    And loop-read-file-refuses-oversized-file: the result text does not contain "too large"
