Feature: list_files and search_text report a missing path as not found
  This feature checks that a path argument naming nothing under the root is refused as not
  found, while an existing path with an empty Git result keeps its empty answer.

  Scenario: Calling list_files with a path naming a directory that was never created is refused
    Given loop-search-list-missing-path-not-found: a temporary Git repository with the tracked file "kept.txt" holding the line "needle"
    When loop-search-list-missing-path-not-found: list_files is called with the path "nosuchdir"
    Then loop-search-list-missing-path-not-found: the tool result text is exactly "error: nosuchdir does not exist"
    And loop-search-list-missing-path-not-found: the tool result has the error kind "not_found"

  Scenario: Calling search_text with a pattern and a path naming a missing subdirectory is refused
    Given loop-search-list-missing-path-not-found: a temporary Git repository with the tracked file "kept.txt" holding the line "needle"
    When loop-search-list-missing-path-not-found: search_text is called with the pattern "needle" and the path "missing/sub"
    Then loop-search-list-missing-path-not-found: the tool result text is exactly "error: missing/sub does not exist"
    And loop-search-list-missing-path-not-found: the tool result has the error kind "not_found"

  Scenario: Calling list_files on a directory that exists but holds no tracked or untracked files still succeeds
    Given loop-search-list-missing-path-not-found: a temporary Git repository with the tracked file "kept.txt" holding the line "needle"
    And loop-search-list-missing-path-not-found: the folder "emptydir" exists in it and holds no file
    When loop-search-list-missing-path-not-found: list_files is called with the path "emptydir"
    Then loop-search-list-missing-path-not-found: the tool result text is exactly "(no files)"
    And loop-search-list-missing-path-not-found: the tool result is not an error

  Scenario: Calling search_text on an existing file that has no line matching the pattern still succeeds
    Given loop-search-list-missing-path-not-found: a temporary Git repository with the tracked file "notes.txt" holding the line "alpha"
    When loop-search-list-missing-path-not-found: search_text is called with the pattern "needle" and the path "notes.txt"
    Then loop-search-list-missing-path-not-found: the tool result text is exactly "(no matches)"
    And loop-search-list-missing-path-not-found: the tool result is not an error
