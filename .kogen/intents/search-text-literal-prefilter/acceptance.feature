Feature: Search text prefilters literal patterns in Git
  This feature checks that search_text passes a plain literal pattern to Git as a fixed string
  and keeps the empty-pattern route for every other pattern.

  Scenario: A literal pattern reaches Git in place of the empty pattern
    Given search-text-literal-prefilter: a Git runner that records its calls
    When search-text-literal-prefilter: search_text is called with the pattern "needle_42"
    Then search-text-literal-prefilter: exactly one grep invocation was recorded
    And search-text-literal-prefilter: the grep invocation has the argument "-F"
    And search-text-literal-prefilter: the grep invocation has the argument "-e" followed by "needle_42"
    And search-text-literal-prefilter: the grep invocation lacks the argument "-e" followed by ""
    And search-text-literal-prefilter: the caller contract describes the literal route next to the empty-pattern sentence

  Scenario: A pattern with regexp syntax is searched by listing every line
    Given search-text-literal-prefilter: a Git runner that records its calls
    When search-text-literal-prefilter: search_text is called with the pattern "foo.*bar"
    Then search-text-literal-prefilter: exactly one grep invocation was recorded
    And search-text-literal-prefilter: the grep invocation has the argument "-e" followed by ""
    And search-text-literal-prefilter: the grep invocation lacks the argument "-F"
    And search-text-literal-prefilter: the grep invocation lacks the argument "-e" followed by "foo.*bar"

  Scenario: A literal search in a real repository returns the exact matching lines
    Given search-text-literal-prefilter: a temporary Git repository with the tracked file "tracked.txt" and the untracked file "untracked.txt", each holding the lines "alpha_beta" and "alpha beta"
    When search-text-literal-prefilter: search_text is called with the pattern "alpha_beta"
    Then search-text-literal-prefilter: the result lines are exactly the following, in any order:
      """
      tracked.txt:1:alpha_beta
      untracked.txt:1:alpha_beta
      """

  Scenario: A literal that appears nowhere reports no matches
    Given search-text-literal-prefilter: a temporary Git repository with the tracked file "tracked.txt" and the untracked file "untracked.txt", each holding the lines "alpha_beta" and "alpha beta"
    When search-text-literal-prefilter: search_text is called with the pattern "absent_token_9"
    Then search-text-literal-prefilter: the result text is "(no matches)"
    And search-text-literal-prefilter: the result has no error kind
