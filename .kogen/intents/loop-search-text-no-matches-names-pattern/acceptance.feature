Feature: search_text names the pattern and path when nothing matches
  This feature covers the search_text tool answering a search that finds nothing with a reply
  that names the pattern, and the path when the call has one, exactly as the caller wrote
  them, while a search that finds matches keeps its answer.

  Scenario: A search_text call whose pattern matches nothing in the repository and has no path argument is answered with the pattern named
    Given loop-search-text-no-matches-names-pattern: a repository holding the file "notes.txt" with content "alpha\nneedle in a line\n"
    When loop-search-text-no-matches-names-pattern: the model calls search_text with pattern "zzqq_absent_token" and no path
    Then loop-search-text-no-matches-names-pattern: the result text is exactly "(no matches for zzqq_absent_token)"
    And loop-search-text-no-matches-names-pattern: the result is not an error

  Scenario: A search_text call with a path argument that finds nothing is answered with both the pattern and the path named
    Given loop-search-text-no-matches-names-pattern: a repository holding the file "docs/guide.md" with content "guide text\n"
    When loop-search-text-no-matches-names-pattern: the model calls search_text with pattern "zzqq_absent_token" and path "docs"
    Then loop-search-text-no-matches-names-pattern: the result text is exactly "(no matches for zzqq_absent_token under docs)"
    And loop-search-text-no-matches-names-pattern: the result is not an error

  Scenario: A search_text call whose regular expression is not a plain literal, so it goes through the regular-expression filter, also names the pattern when nothing matches
    Given loop-search-text-no-matches-names-pattern: a repository holding the file "notes.txt" with content "alpha\nneedle in a line\n"
    When loop-search-text-no-matches-names-pattern: the model calls search_text with pattern "zz[0-9]+qq" and no path
    Then loop-search-text-no-matches-names-pattern: the result text is exactly "(no matches for zz[0-9]+qq)"
    And loop-search-text-no-matches-names-pattern: the result is not an error

  Scenario: A search_text call that does find matches is unchanged
    Given loop-search-text-no-matches-names-pattern: a repository holding the file "notes.txt" with content "alpha\nneedle in a line\n"
    And loop-search-text-no-matches-names-pattern: a file "other.txt" with content "other\n"
    When loop-search-text-no-matches-names-pattern: the model calls search_text with pattern "needle" and no path
    Then loop-search-text-no-matches-names-pattern: the result text is exactly "notes.txt:2:needle in a line"
    And loop-search-text-no-matches-names-pattern: the result text does not contain "(no matches"

  Scenario: A search_text call names the path exactly as the caller wrote it
    Given loop-search-text-no-matches-names-pattern: a repository holding the file "docs/guide.md" with content "guide text\n"
    When loop-search-text-no-matches-names-pattern: the model calls search_text with pattern "zzqq_absent_token" and path "docs/"
    Then loop-search-text-no-matches-names-pattern: the result text is exactly "(no matches for zzqq_absent_token under docs/)"
    And loop-search-text-no-matches-names-pattern: the result is not an error
