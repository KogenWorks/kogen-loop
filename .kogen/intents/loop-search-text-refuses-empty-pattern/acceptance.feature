Feature: search_text refuses an empty pattern
  This feature checks that search_text refuses an empty regular expression instead of listing every
  line of every file, while non-empty patterns (which list path:number:text lines), the
  missing-argument refusal and the path refusals keep their behavior.

  Scenario: Calling search_text with the pattern set to an empty string in a repository with tracked files is refused
    Given loop-search-text-refuses-empty-pattern: a temporary Git repository with the tracked file "a.txt" holding "alpha line\n\nbeta line\n"
    When loop-search-text-refuses-empty-pattern: search_text is called with the pattern ""
    Then loop-search-text-refuses-empty-pattern: the tool result text is exactly "error: pattern is empty; give a regular expression to search for"
    And loop-search-text-refuses-empty-pattern: the tool result has the error kind "git_failed"

  Scenario: Calling search_text with the pattern `.` in the same repository still lists matching lines
    Given loop-search-text-refuses-empty-pattern: a temporary Git repository with the tracked file "a.txt" holding "alpha line\n\nbeta line\n"
    When loop-search-text-refuses-empty-pattern: search_text is called with the pattern "."
    Then loop-search-text-refuses-empty-pattern: the tool result text is exactly "a.txt:1:alpha line\na.txt:3:beta line"
    And loop-search-text-refuses-empty-pattern: the tool result is not an error

  Scenario: Calling search_text with the pattern argument absent is still reported as a missing argument
    Given loop-search-text-refuses-empty-pattern: a temporary Git repository with the tracked file "a.txt" holding "alpha line\n\nbeta line\n"
    When loop-search-text-refuses-empty-pattern: search_text is called without a pattern argument
    Then loop-search-text-refuses-empty-pattern: the tool result text is exactly "error: argument pattern must be a string"
    And loop-search-text-refuses-empty-pattern: the tool result has the malformed class "missing_argument"

  Scenario: Calling search_text with an empty pattern and a pathspec that is outside the root is refused for the pathspec
    Given loop-search-text-refuses-empty-pattern: a temporary Git repository with the tracked file "a.txt" holding "alpha line\n\nbeta line\n"
    When loop-search-text-refuses-empty-pattern: search_text is called with the pattern "" and the path "../outside"
    Then loop-search-text-refuses-empty-pattern: the tool result text is exactly "error: ../outside: path is outside the repository root; reads are confined to the repository root"
    And loop-search-text-refuses-empty-pattern: the tool result has the error kind "outside_root"
