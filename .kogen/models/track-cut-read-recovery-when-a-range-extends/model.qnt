module cutReadRecovery {
  var phase: int
  var omitted: Set[int]
  var delivered: Set[int]
  var recovered: Set[int]
  var noticeKept: bool

  val fileLines = Set(1, 2, 3)
  val noticeLine = 4

  action init = all {
    phase' = 0,
    omitted' = Set(),
    delivered' = Set(),
    recovered' = Set(),
    noticeKept' = true,
  }

  action cut = all {
    phase == 0,
    phase' = 1,
    omitted' = Set(2, 3),
    delivered' = Set(1),
    recovered' = Set(),
    noticeKept' = noticeKept,
  }

  action recover = {
    nondet lines = Set(Set(1), Set(2), Set(2, 3), Set(3)).oneOf()
    all {
      phase == 1,
      phase' = 2,
      omitted' = omitted,
      delivered' = lines,
      recovered' = omitted.intersect(lines),
      noticeKept' = noticeKept,
    }
  }

  action stay = all {
    phase == 2,
    phase' = phase,
    omitted' = omitted,
    delivered' = delivered,
    recovered' = recovered,
    noticeKept' = noticeKept,
  }

  action step = any { cut, recover, stay }

  val NoNoticeLine = not(omitted.contains(noticeLine)) and omitted.subseteq(fileLines)
  val ExactRecovery = phase != 2 or recovered == omitted.intersect(delivered)
  val NoticeKept = noticeKept
}
