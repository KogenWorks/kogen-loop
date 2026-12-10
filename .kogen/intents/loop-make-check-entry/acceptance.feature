Feature: One make check entry point
  This feature covers the Makefile check target that runs the repository's Go checks in order.

  Scenario: `make check` runs the listed checks in order
    When loop-make-check-entry: I run make -n check in the repository root
    Then loop-make-check-entry: make succeeded and printed exactly these commands:
      """
      test -z "$(gofmt -l .)"
      go test ./...
      go vet ./...
      go build -o /dev/null ./...
      """
    And loop-make-check-entry: make -n check in a scratch copy of the Makefile with an existing file named check still prints exactly these commands:
      """
      test -z "$(gofmt -l .)"
      go test ./...
      go vet ./...
      go build -o /dev/null ./...
      """

  Scenario: It stops at the first failure
    When loop-make-check-entry: I run make check in a scratch copy of the Makefile where "gofmt" fails
    Then loop-make-check-entry: make exited non-zero
    And loop-make-check-entry: the commands that ran were exactly:
      """
      gofmt -l .
      """
    When loop-make-check-entry: I run make check in a scratch copy of the Makefile where "go test" fails
    Then loop-make-check-entry: make exited non-zero
    And loop-make-check-entry: the commands that ran were exactly:
      """
      gofmt -l .
      go test ./...
      """
    When loop-make-check-entry: I run make check in a scratch copy of the Makefile where "go vet" fails
    Then loop-make-check-entry: make exited non-zero
    And loop-make-check-entry: the commands that ran were exactly:
      """
      gofmt -l .
      go test ./...
      go vet ./...
      """
    When loop-make-check-entry: I run make check in a scratch copy of the Makefile where "go build" fails
    Then loop-make-check-entry: make exited non-zero
    And loop-make-check-entry: the commands that ran were exactly:
      """
      gofmt -l .
      go test ./...
      go vet ./...
      go build -o /dev/null ./...
      """
    When loop-make-check-entry: I run make check in a scratch copy of the Makefile where "none" fails
    Then loop-make-check-entry: make exited zero
    And loop-make-check-entry: the commands that ran were exactly:
      """
      gofmt -l .
      go test ./...
      go vet ./...
      go build -o /dev/null ./...
      """

  Scenario: The README names it
    Then loop-make-check-entry: README.md has a paragraph telling the reader to run "make check" before finishing a change

  Scenario: Nothing else changes
    Then loop-make-check-entry: the repository root has a Makefile
    And loop-make-check-entry: .kogen/project.yaml has the SHA-256 "8151e95a0e21bc33176ed60055b83e0ea308b4b6925b9ab5c7e9006a610b6578"
