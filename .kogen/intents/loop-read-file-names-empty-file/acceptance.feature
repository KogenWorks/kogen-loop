Feature: read_file names an empty file
  This feature covers the text read_file returns for a successful read of a zero-byte file
  and keeps numbered output for every file that has any content.

  Scenario: A model reads a zero-byte file inside the workspace with read_file and no line arguments
    Given loop-read-file-names-empty-file: a workspace file "target.txt" whose content is ""
    When loop-read-file-names-empty-file: the model reads that file with read_file and no line arguments
    Then loop-read-file-names-empty-file: the result text is exactly "(empty file)"
    And loop-read-file-names-empty-file: the result is not an error

  Scenario: A model reads a file whose only content is a single newline
    Given loop-read-file-names-empty-file: a workspace file "target.txt" whose content is "\n"
    When loop-read-file-names-empty-file: the model reads that file with read_file and no line arguments
    Then loop-read-file-names-empty-file: the result text is exactly "1\t"
    And loop-read-file-names-empty-file: the result text does not contain "(empty file)"
    And loop-read-file-names-empty-file: the result is not an error

  Scenario: A model reads a zero-byte file with start_line set to 1 and end_line set to 5
    Given loop-read-file-names-empty-file: a workspace file "target.txt" whose content is ""
    When loop-read-file-names-empty-file: the model reads that file with read_file with start_line 1 and end_line 5
    Then loop-read-file-names-empty-file: the result text is exactly "(empty file)"
    And loop-read-file-names-empty-file: the result is not an error

  Scenario: A model reads a file holding the two lines `alpha` and `beta`
    Given loop-read-file-names-empty-file: a workspace file "target.txt" whose content is "alpha\nbeta\n"
    When loop-read-file-names-empty-file: the model reads that file with read_file and no line arguments
    Then loop-read-file-names-empty-file: the result text is exactly "1\talpha\n2\tbeta"
    And loop-read-file-names-empty-file: the result text does not contain "(empty file)"
    And loop-read-file-names-empty-file: the result is not an error
