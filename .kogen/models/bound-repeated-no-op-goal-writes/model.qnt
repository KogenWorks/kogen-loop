module model {
  var stalls: int
  var fresh: bool
  var outcome: str
  action init = all { stalls' = 0, fresh' = false, outcome' = "open" }
  action step = {
    nondet turn = Set("repeat", "read", "fix").oneOf()
    val count = if (turn == "repeat") stalls + 1 else stalls
    all {
      stalls' = if (outcome == "open") count else stalls,
      fresh' = (fresh or (outcome == "open" and count == 2)),
      outcome' = if (outcome != "open") outcome else if (turn == "fix") "reached" else if (count == 4) "unchanged" else "open"
    }
  }
  val bounded = (stalls == 4) == (outcome == "unchanged") and (fresh == (stalls >= 2))
}
