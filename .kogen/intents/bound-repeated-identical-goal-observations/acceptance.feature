Feature: Prevent identical evidence from sustaining an unmet goal

  Scenario: Alternating reads across context resets
    Then bound-repeated-identical-goal-observations: cycle returns the expected record
      """
      ["", "unchanged", ["first", "second"], 6, 2, [5], 6, 6, 6, "a", ["1\ta", "1\tb", "1\ta", "1\tb", "1\ta", "1\tb"]]
      """

  Scenario: Unhooked alternating reads
    Then bound-repeated-identical-goal-observations: native returns the expected record
      """
      ["", "unchanged", ["first", "second"], 6, 2, [5], 6, 6, 0, "a", null]
      """

  Scenario: Repair after fresh recovery
    Then bound-repeated-identical-goal-observations: repair returns the expected record
      """
      ["", "reached", null, 5, 2, [5], 5, 5, 5, "fixed", ["1\ta", "1\tb", "1\ta", "1\tb", "ok: replaced A (5 bytes)"]]
      """

  Scenario: Cancellation after fresh recovery
    Then bound-repeated-identical-goal-observations: cancel returns the expected record
      """
      ["canceled", "", null, 0, 0, [5], 5, 4, 5, "a", ["1\ta", "1\tb", "1\ta", "1\tb"]]
      """

  Scenario: New paths with equal results
    Then bound-repeated-identical-goal-observations: files returns the expected record
      """
      ["", "unchanged", ["first", "second"], 22, 2, [21], 22, 22, 22, "a", ["1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\tsame", "1\ta", "1\tb", "1\ta", "1\tb", "1\ta", "1\tb"]]
      """

  Scenario: New ranges with equal results
    Then bound-repeated-identical-goal-observations: ranges returns the expected record
      """
      ["", "unchanged", ["first", "second"], 22, 2, [21], 22, 22, 22, "a", ["(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "(empty file)", "1\ta", "1\tb", "1\ta", "1\tb", "1\ta", "1\tb"]]
      """

  Scenario: Changed content for fixed arguments
    Then bound-repeated-identical-goal-observations: contents returns the expected record
      """
      ["", "unchanged", ["first", "second"], 22, 2, [21], 22, 22, 22, "a", ["1\t1", "1\t2", "1\t3", "1\t4", "1\t5", "1\t6", "1\t7", "1\t8", "1\t9", "1\t10", "1\t11", "1\t12", "1\t13", "1\t14", "1\t15", "1\t16", "1\ta", "1\tb", "1\ta", "1\tb", "1\ta", "1\tb"]]
      """

  Scenario: New shell evidence
    Then bound-repeated-identical-goal-observations: evidence returns the expected record
      """
      ["", "unchanged", ["first", "second"], 22, 2, [21], 22, 22, 22, "a", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "1\ta", "1\tb", "1\ta", "1\tb", "1\ta", "1\tb"]]
      """
