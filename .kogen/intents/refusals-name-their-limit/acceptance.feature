Feature: Name the limit in request refusals

  Scenario: kogen-loop refuses a request because it reached a configured limit. Outcome: the refusal names the specific limit and its configured value; refusals that omit either are rejected. Reject an implementation that gives only a generic refusal without identifying the limiting value.
    When refusals-name-their-limit: a direct loop request reaches each configured stage limit
      | kind     | value                | reason                     |
      | deadline | 2030-04-05T06:07:08Z | request_budget_deadline    |
      | deadline | 2031-08-09T10:11:12Z | request_budget_deadline    |
      | input    | 17                   | request_budget_input_limit |
      | input    | 29                   | request_budget_input_limit |
      | requests | 3                    | request_budget_exhausted   |
      | requests | 7                    | request_budget_exhausted   |
    Then refusals-name-their-limit: each refusal identifies its limit and configured value without dispatch
