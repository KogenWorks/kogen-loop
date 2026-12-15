module recovery {
  var idle: bool
  var recoveries: int
  var state: str
  var red: bool
  action init = all {idle' = false, recoveries' = 0, state' = "running", red' = true}
  action step = {
    nondet turn = Set("inactive", "action", "green").oneOf()
    val repeatIdle = idle and turn == "inactive"
    all {
      idle' = (state == "running" and not(idle) and turn == "inactive"),
      recoveries' = if (state == "running" and repeatIdle and recoveries == 0) 1 else recoveries,
      state' = if (state != "running") state else if (turn == "green") "reached" else if (repeatIdle and recoveries == 1) "unchanged" else "running",
      red' = (red and (state != "running" or turn != "green"))
    }
  }
  val safe = recoveries <= 1 and ((state == "reached") == not(red)) and (state != "unchanged" or recoveries == 1)
}
