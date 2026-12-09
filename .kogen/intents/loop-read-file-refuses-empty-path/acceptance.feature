Feature: read_file refuses an empty path
  This feature covers the path argument of the read_file tool: the empty string is refused with a message that says the path is empty, while a single space and the root folder named by a dot keep their ordinary outcomes.

  Scenario: A read_file call with path set to an empty string is refused
    When loop-read-file-refuses-empty-path: the model calls read_file on ""
    Then loop-read-file-refuses-empty-path: the result text is "error: path is empty; give the path of a file to read"
    And loop-read-file-refuses-empty-path: the malformed class is "missing_argument"
    And loop-read-file-refuses-empty-path: the error kind is ""

  Scenario: A read_file call whose path is a single space is not treated as empty
    Given loop-read-file-refuses-empty-path: a workspace file " " holding "hello\n"
    When loop-read-file-refuses-empty-path: the model calls read_file on " "
    Then loop-read-file-refuses-empty-path: the result text does not contain "path is empty"
    And loop-read-file-refuses-empty-path: the result text is "1\thello"

  Scenario: A read_file call with an empty path and a start_line argument of 2 is still refused for the path
    When loop-read-file-refuses-empty-path: the model calls read_file on "" with start_line 2
    Then loop-read-file-refuses-empty-path: the result text is "error: path is empty; give the path of a file to read"
    And loop-read-file-refuses-empty-path: the malformed class is "missing_argument"

  Scenario: A read_file call with path "." names the workspace root folder
    When loop-read-file-refuses-empty-path: the model calls read_file on "."
    Then loop-read-file-refuses-empty-path: the result text is "error: . is a folder; use list_files"
    And loop-read-file-refuses-empty-path: the error kind is "is_folder"
