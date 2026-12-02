module migration {
  type Phase = SourceLive | SourceFrozen | TargetLive | TargetFrozen

  pure val VALUES = Set(1, 2, 3)
  pure val APPROVAL_VALUE = 9

  var phase: Phase
  var sourceValue: int
  var targetValue: int
  var journal: List[int]
  var committedUnacknowledged: bool
  var approvalPending: bool
  var nonAuthorityWrite: bool
  var rolledBackAfterLostAck: bool

  action init = all {
    phase' = SourceLive,
    sourceValue' = 0,
    targetValue' = 0,
    journal' = List(),
    committedUnacknowledged' = false,
    approvalPending' = false,
    nonAuthorityWrite' = false,
    rolledBackAfterLostAck' = false,
  }

  action keepFlags = all {
    committedUnacknowledged' = committedUnacknowledged, approvalPending' = approvalPending,
    nonAuthorityWrite' = nonAuthorityWrite, rolledBackAfterLostAck' = rolledBackAfterLostAck,
  }

  action sourceWrite(v: int): bool = all {
    phase == SourceLive, sourceValue' = v,
    phase' = phase, targetValue' = targetValue, journal' = journal, keepFlags,
  }

  action freezeSource: bool = all {
    phase == SourceLive, phase' = SourceFrozen,
    sourceValue' = sourceValue, targetValue' = targetValue, journal' = journal, keepFlags,
  }

  action importAndSwitch: bool = all {
    phase == SourceFrozen,
    targetValue' = sourceValue,
    phase' = TargetLive,
    journal' = List(),
    sourceValue' = sourceValue,
    committedUnacknowledged' = false,
    approvalPending' = approvalPending, nonAuthorityWrite' = nonAuthorityWrite,
    rolledBackAfterLostAck' = rolledBackAfterLostAck,
  }

  action targetWrite(v: int, acknowledged: bool): bool = all {
    phase == TargetLive,
    targetValue' = v,
    journal' = if (acknowledged) journal.append(v) else journal,
    committedUnacknowledged' = (committedUnacknowledged or not(acknowledged)),
    phase' = phase, sourceValue' = sourceValue,
    approvalPending' = approvalPending, nonAuthorityWrite' = nonAuthorityWrite,
    rolledBackAfterLostAck' = rolledBackAfterLostAck,
  }

  action approvalDecided: bool = all {
    not(approvalPending), approvalPending' = true,
    phase' = phase, sourceValue' = sourceValue, targetValue' = targetValue, journal' = journal,
    committedUnacknowledged' = committedUnacknowledged, nonAuthorityWrite' = nonAuthorityWrite,
    rolledBackAfterLostAck' = rolledBackAfterLostAck,
  }

  action approvalApplied: bool = all {
    approvalPending, approvalPending' = false,
    targetValue' = APPROVAL_VALUE,
    journal' = if (phase == TargetLive) journal.append(APPROVAL_VALUE) else journal,
    nonAuthorityWrite' = (nonAuthorityWrite or phase != TargetLive),
    phase' = phase, sourceValue' = sourceValue,
    committedUnacknowledged' = committedUnacknowledged, rolledBackAfterLostAck' = rolledBackAfterLostAck,
  }

  action freezeTarget: bool = all {
    phase == TargetLive, phase' = TargetFrozen,
    sourceValue' = sourceValue, targetValue' = targetValue, journal' = journal, keepFlags,
  }

  action replayAndSwitchBack: bool = {
    val replayed = if (journal.length() > 0) journal[journal.length() - 1] else sourceValue
    all {
      phase == TargetFrozen,
      replayed == targetValue,
      sourceValue' = replayed,
      phase' = SourceLive,
      targetValue' = targetValue, journal' = journal,
      rolledBackAfterLostAck' = (rolledBackAfterLostAck or committedUnacknowledged),
      committedUnacknowledged' = committedUnacknowledged, approvalPending' = approvalPending,
      nonAuthorityWrite' = nonAuthorityWrite,
    }
  }

  action step = any {
    nondet v = VALUES.oneOf()
    sourceWrite(v),
    freezeSource,
    importAndSwitch,
    nondet v = VALUES.oneOf()
    nondet acknowledged = Set(true, false).oneOf()
    targetWrite(v, acknowledged),
    approvalDecided,
    approvalApplied,
    freezeTarget,
    replayAndSwitchBack,
  }

  val noWriteOutsideAuthority = not(nonAuthorityWrite)
  val rollbackBlockedByLostAck = not(rolledBackAfterLostAck)
  val sourceMatchesTargetWhenSourceLive =
    phase == SourceLive and journal.length() > 0 implies sourceValue == journal[journal.length() - 1]
}
