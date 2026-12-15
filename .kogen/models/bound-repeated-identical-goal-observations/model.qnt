module model {
  var seen: Set[int]
  var idle: bool
  var resets: int
  var status: str
  action init = all {seen'=Set(), idle'=false, resets'=0, status'="open"}
  action step = {
    nondet x = Set(0,1,2).oneOf()
    val pair = idle and seen.contains(x)
    all {
      status == "open",
      seen'=seen.union(Set(x)),
      idle'=(seen.contains(x) and not(idle)),
      resets'=if (pair and resets == 0) 1 else resets,
      status'=if (x == 2) "reached" else if (pair and resets == 1) "unchanged" else "open"
    }
  }
  val safe = resets <= 1 and (status != "unchanged" or (resets == 1 and not(idle))) and (status == "reached" iff seen.contains(2))
}
