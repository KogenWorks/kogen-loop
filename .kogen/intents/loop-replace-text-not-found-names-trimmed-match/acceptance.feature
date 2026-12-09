Feature: replace_text names a match that differs only by edge whitespace
  This feature covers the not-found refusal of the replace_text tool: when old_text is not found but its trimmed form occurs exactly once, the refusal names the line of that match, and in every other case the refusal is the plain not-found error; the file is never edited by such a call.

  Scenario: A file holds the lines 'alpha', 'beta', 'gamma' and replace_text is called with old_text '  beta\n' (leading spaces, trailing newline) and any new_text
    Given loop-replace-text-not-found-names-trimmed-match: a workspace file "notes.txt" holding "alpha\nbeta\ngamma\n"
    When loop-replace-text-not-found-names-trimmed-match: the model calls replace_text with path "notes.txt", old_text "  beta\n" and new_text "delta"
    Then loop-replace-text-not-found-names-trimmed-match: the result text is "error: notes.txt: old_text not found; old_text matches once without its leading and trailing whitespace, starting at line 2; remove that whitespace from old_text"
    And loop-replace-text-not-found-names-trimmed-match: the error kind is "file_error"
    And loop-replace-text-not-found-names-trimmed-match: the workspace file "notes.txt" still holds "alpha\nbeta\ngamma\n"

  Scenario: A file contains the word 'beta' on two different lines and replace_text is called with old_text ' beta ' (padded with spaces)
    Given loop-replace-text-not-found-names-trimmed-match: a workspace file "notes.txt" holding "alpha\nbeta\nbeta\n"
    When loop-replace-text-not-found-names-trimmed-match: the model calls replace_text with path "notes.txt", old_text " beta " and new_text "delta"
    Then loop-replace-text-not-found-names-trimmed-match: the result text is "error: notes.txt: old_text not found"
    And loop-replace-text-not-found-names-trimmed-match: the error kind is "file_error"
    And loop-replace-text-not-found-names-trimmed-match: the workspace file "notes.txt" still holds "alpha\nbeta\nbeta\n"

  Scenario: A file contains 'alpha' and replace_text is called with old_text '   ' (only whitespace) and then with old_text ' zeta ' where 'zeta' is absent
    Given loop-replace-text-not-found-names-trimmed-match: a workspace file "notes.txt" holding "alpha\n"
    When loop-replace-text-not-found-names-trimmed-match: the model calls replace_text with path "notes.txt", old_text "   " and new_text "delta"
    Then loop-replace-text-not-found-names-trimmed-match: the result text is "error: notes.txt: old_text not found"
    And loop-replace-text-not-found-names-trimmed-match: the workspace file "notes.txt" still holds "alpha\n"
    When loop-replace-text-not-found-names-trimmed-match: the model calls replace_text with path "notes.txt", old_text " zeta " and new_text "delta"
    Then loop-replace-text-not-found-names-trimmed-match: the result text is "error: notes.txt: old_text not found"
    And loop-replace-text-not-found-names-trimmed-match: the error kind is "file_error"
    And loop-replace-text-not-found-names-trimmed-match: the workspace file "notes.txt" still holds "alpha\n"

  Scenario: A file holds 'alpha' and 'beta' and replace_text is called with old_text 'beta ' (one trailing space) and new_text 'delta'
    Given loop-replace-text-not-found-names-trimmed-match: a workspace file "notes.txt" holding "alpha\nbeta\n"
    When loop-replace-text-not-found-names-trimmed-match: the model calls replace_text with path "notes.txt", old_text "beta " and new_text "delta"
    Then loop-replace-text-not-found-names-trimmed-match: the result text does not start with "ok:"
    And loop-replace-text-not-found-names-trimmed-match: the result text contains "starting at line 2"
    And loop-replace-text-not-found-names-trimmed-match: the workspace file "notes.txt" still holds "alpha\nbeta\n"
