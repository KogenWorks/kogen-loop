Feature: write_file reports what it did
  This feature covers the write_file tool answering a successful call with the path as given,
  whether the file was created or replaced and the number of bytes written, while refused
  writes keep their existing text.

  Scenario: A write_file call for a path that does not exist yet, with the content `hello\n`, returns text that contains the path, `6 bytes` and the word `created`
    When write-file-reports-bytes-and-created-or-replaced: the model calls write_file with path "notes/new.txt" and content "hello\n"
    Then write-file-reports-bytes-and-created-or-replaced: the result text contains "notes/new.txt"
    And write-file-reports-bytes-and-created-or-replaced: the result text contains "6 bytes"
    And write-file-reports-bytes-and-created-or-replaced: the result text contains the word "created"
    And write-file-reports-bytes-and-created-or-replaced: the result text does not contain the word "replaced"
    And write-file-reports-bytes-and-created-or-replaced: the result text is not exactly "ok"
    And write-file-reports-bytes-and-created-or-replaced: the file "notes/new.txt" reads "hello\n"

  Scenario: Calling write_file on a path that already holds a file, with different content of 3 bytes, returns text that contains the path, `3 bytes` and the word `replaced`
    Given write-file-reports-bytes-and-created-or-replaced: a repository file "old.txt" holds "previous content\n"
    When write-file-reports-bytes-and-created-or-replaced: the model calls write_file with path "old.txt" and content "new"
    Then write-file-reports-bytes-and-created-or-replaced: the result text contains "old.txt"
    And write-file-reports-bytes-and-created-or-replaced: the result text contains "3 bytes"
    And write-file-reports-bytes-and-created-or-replaced: the result text contains the word "replaced"
    And write-file-reports-bytes-and-created-or-replaced: the result text does not contain the word "created"
    And write-file-reports-bytes-and-created-or-replaced: the file "old.txt" reads "new"

  Scenario: Writing empty content to a new path returns text that contains `0 bytes` and the word `created`
    When write-file-reports-bytes-and-created-or-replaced: the model calls write_file with path "empty.txt" and content ""
    Then write-file-reports-bytes-and-created-or-replaced: the result text contains "0 bytes"
    And write-file-reports-bytes-and-created-or-replaced: the result text contains the word "created"
    And write-file-reports-bytes-and-created-or-replaced: the file "empty.txt" reads ""

  Scenario: A write_file call for a path in the protected acceptance baseline list is refused with the existing `refused:` text
    Given write-file-reports-bytes-and-created-or-replaced: a repository file "checks/accept.txt" holds "keep"
    And write-file-reports-bytes-and-created-or-replaced: the approved baseline protects "checks/accept.txt"
    When write-file-reports-bytes-and-created-or-replaced: the model calls write_file with path "checks/accept.txt" and content "overwrite"
    Then write-file-reports-bytes-and-created-or-replaced: the result text begins with "refused:"
    And write-file-reports-bytes-and-created-or-replaced: the result text does not contain the word "created"
    And write-file-reports-bytes-and-created-or-replaced: the result text does not contain the word "replaced"
    And write-file-reports-bytes-and-created-or-replaced: the file "checks/accept.txt" reads "keep"
