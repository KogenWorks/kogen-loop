Feature: Use made-up private names in all public tests

  Scenario: The three step files hold no real private machine or account name
    Then kogen-loop-public-tests-name-nothing-private: none of the three step files holds a real private machine or account name, whole or split
    And kogen-loop-public-tests-name-nothing-private: the author name pattern stays in the two name-check step files

  Scenario: Made-up names of each form fail both name checks
    Then kogen-loop-public-tests-name-nothing-private: each made-up name form placed in a file read by "features/steps/l_public_ready.js" fails that check
    And kogen-loop-public-tests-name-nothing-private: each made-up name form placed in a file read by "features/steps/l-public-tree-private-paths__public.js" fails that check
