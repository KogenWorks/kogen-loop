Feature: make check reports every failing check in one run
  This feature covers the make check entry point and its runner script,
  which runs the command list kept in a file under scripts/ and keeps going
  after a failing command.

  Scenario: All pass
    Given kogen-loop-check-all-failures: a temporary copy of the Makefile and the scripts directory
    And kogen-loop-check-all-failures: the temporary command list is:
      """
      echo alpha
      test -z ""
      true
      """
    When kogen-loop-check-all-failures: I run make check in the temporary copy
    Then kogen-loop-check-all-failures: the exit status is zero
    Then kogen-loop-check-all-failures: the output ends with the summary block:
      """
      check summary:
      PASS echo alpha
      PASS test -z ""
      PASS true
      """
    Then kogen-loop-check-all-failures: the repository command list is, in order:
      """
      test -z "$(gofmt -l .)"
      go test ./...
      go vet ./...
      go build -o /dev/null ./...
      """

  Scenario: Two failures shown together
    Given kogen-loop-check-all-failures: a temporary copy of the Makefile and the scripts directory
    And kogen-loop-check-all-failures: the temporary command list is:
      """
      echo first-ok
      echo boom-one; exit 1
      echo middle-ok
      echo boom-two >&2; exit 2
      """
    When kogen-loop-check-all-failures: I run make check in the temporary copy
    Then kogen-loop-check-all-failures: the exit status is not zero
    Then kogen-loop-check-all-failures: the output ends with the summary block:
      """
      check summary:
      PASS echo first-ok
      FAIL echo boom-one; exit 1
      PASS echo middle-ok
      FAIL echo boom-two >&2; exit 2
      """
    Then kogen-loop-check-all-failures: above the summary, the lines under "== FAIL echo boom-one; exit 1" include "boom-one"
    Then kogen-loop-check-all-failures: above the summary, the lines under "== FAIL echo boom-two >&2; exit 2" include "boom-two"

  Scenario: Later commands still run
    Given kogen-loop-check-all-failures: a temporary copy of the Makefile and the scripts directory
    And kogen-loop-check-all-failures: the temporary command list is:
      """
      echo first-fails; exit 1
      echo second-ok
      echo third-fails; exit 4
      echo fourth-ok
      """
    When kogen-loop-check-all-failures: I run make check in the temporary copy
    Then kogen-loop-check-all-failures: the exit status is not zero
    Then kogen-loop-check-all-failures: the output ends with the summary block:
      """
      check summary:
      FAIL echo first-fails; exit 1
      PASS echo second-ok
      FAIL echo third-fails; exit 4
      PASS echo fourth-ok
      """
