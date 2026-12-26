Feature: Living specification checked by every build
  This feature verifies that the repository contains the offline living specification under spec/ and that .kogen/project.yaml runs sh spec/check.sh on every Build.

  Scenario: Executable spec check script passes all 23 living-spec scenarios
    Given living-spec-checked-by-every-build: the repository checkout is ready
    Then living-spec-checked-by-every-build: running the living-spec check script passes 23 scenarios

  Scenario: Four prose and feature chapters exist and README explains no Quint model
    Given living-spec-checked-by-every-build: the repository checkout is ready
    Then living-spec-checked-by-every-build: the living-spec directory contains 4 prose chapters, 4 feature chapters, and a README explaining "no Quint model"

  Scenario: Project configuration registers the spec check
    Given living-spec-checked-by-every-build: the repository checkout is ready
    Then living-spec-checked-by-every-build: project configuration registers the "spec" check with command "sh spec/check.sh"
