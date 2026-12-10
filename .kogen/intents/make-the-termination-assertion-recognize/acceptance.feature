Feature: The termination latency test recognizes a quiescent process group

  This feature runs the existing termination latency test in sys/terminate_latency_test.go
  against a process group left in a chosen state after its leader is reaped, and checks whether
  the test counts the group as gone.

  Scenario: A quiescent group counts as gone
    Given make-the-termination-assertion-recognize: the termination latency test and the group-state driver are available
    When make-the-termination-assertion-recognize: the termination latency test runs with the group left with "only zombie members"
    Then make-the-termination-assertion-recognize: the termination latency test passes

  Scenario: A group with a live member stays active
    Given make-the-termination-assertion-recognize: the termination latency test and the group-state driver are available
    When make-the-termination-assertion-recognize: the termination latency test runs with the group left with "a zombie member and a sleeping member"
    Then make-the-termination-assertion-recognize: the termination latency test fails because the group is still active
    When make-the-termination-assertion-recognize: the termination latency test runs with the group left with "only zombie members"
    Then make-the-termination-assertion-recognize: the termination latency test passes
