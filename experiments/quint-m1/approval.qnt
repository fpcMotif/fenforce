module approval {
  type Stage = Qualification | Proposal | ClosedWon | ClosedLost
  type Outcome = None | Pending | Approved | Rejected | Cancelled | Expired
  type Application = NotApplied | Applied | Blocked

  pure val ACTORS = Set("sellerA", "sellerB", "managerA")
  pure val SELLERS = Set("sellerA", "sellerB")
  pure val EXPIRY_DAYS = 2
  pure val MAX_DAY = 3

  var stage: Stage
  var revision: int
  var discount: int
  var owner: str
  var trashed: bool
  var active: str -> bool
  var role: str -> str
  var day: int

  var outcome: Outcome
  var application: Application
  var requester: str
  var snapshotRevision: int
  var requestedDiscount: int
  var localCancelled: bool
  var localExpired: bool

  var feishuDecision: Outcome
  var feishuApprover: str
  var feishuDecidedDay: int
  var revokedAfterDecision: bool

  var applications: int
  var appliedWhileTrashed: bool
  var appliedAfterLocalExpiry: bool
  var appliedAfterRevocation: bool
  var appliedAfterDecisionDeadline: bool

  pure def canAccess(actorRole: str, accountOwner: str, actor: str): bool =
    actorRole == "manager" or (actorRole == "seller" and accountOwner == actor)

  action init = all {
    stage' = Proposal,
    revision' = 1,
    discount' = 0,
    owner' = "sellerA",
    trashed' = false,
    active' = ACTORS.mapBy(_ => true),
    role' = Map("sellerA" -> "seller", "sellerB" -> "seller", "managerA" -> "manager"),
    day' = 0,
    outcome' = None,
    application' = NotApplied,
    requester' = "",
    snapshotRevision' = 0,
    requestedDiscount' = 0,
    localCancelled' = false,
    localExpired' = false,
    feishuDecision' = None,
    feishuApprover' = "",
    feishuDecidedDay' = -1,
    revokedAfterDecision' = false,
    applications' = 0,
    appliedWhileTrashed' = false,
    appliedAfterLocalExpiry' = false,
    appliedAfterRevocation' = false,
    appliedAfterDecisionDeadline' = false,
  }

  action keepRequest = all {
    outcome' = outcome, application' = application, requester' = requester,
    snapshotRevision' = snapshotRevision, requestedDiscount' = requestedDiscount,
    localCancelled' = localCancelled, localExpired' = localExpired,
  }
  action keepFeishu = all {
    feishuDecision' = feishuDecision, feishuApprover' = feishuApprover,
    feishuDecidedDay' = feishuDecidedDay,
  }
  action keepGhosts = all {
    applications' = applications, appliedWhileTrashed' = appliedWhileTrashed,
    appliedAfterLocalExpiry' = appliedAfterLocalExpiry,
    appliedAfterRevocation' = appliedAfterRevocation,
    appliedAfterDecisionDeadline' = appliedAfterDecisionDeadline,
    revokedAfterDecision' = revokedAfterDecision,
  }
  action keepTarget = all {
    stage' = stage, revision' = revision, discount' = discount, owner' = owner, trashed' = trashed,
  }
  action keepPeople = all { active' = active, role' = role, day' = day }

  action submit(actor: str, requested: int): bool = all {
    outcome == None,
    active.get(actor), role.get(actor) == "seller", canAccess(role.get(actor), owner, actor),
    not(trashed), stage == Proposal,
    outcome' = Pending, application' = NotApplied, requester' = actor,
    snapshotRevision' = revision, requestedDiscount' = requested,
    localCancelled' = false, localExpired' = false,
    keepFeishu, keepGhosts, keepTarget, keepPeople,
  }

  action feishuDecides(approver: str, decision: Outcome): bool = all {
    outcome != None, feishuDecision == None,
    feishuDecision' = decision, feishuApprover' = approver, feishuDecidedDay' = day,
    keepRequest, keepGhosts, keepTarget, keepPeople,
  }

  action deliverDecision: bool = all {
    feishuDecision != None,
    outcome == Pending or outcome == Expired,
    outcome' = feishuDecision,
    application' = application, requester' = requester, snapshotRevision' = snapshotRevision,
    requestedDiscount' = requestedDiscount, localCancelled' = localCancelled, localExpired' = localExpired,
    keepFeishu, keepGhosts, keepTarget, keepPeople,
  }

  action cancelLocally: bool = all {
    outcome == Pending,
    outcome' = Cancelled, localCancelled' = true,
    application' = application, requester' = requester, snapshotRevision' = snapshotRevision,
    requestedDiscount' = requestedDiscount, localExpired' = localExpired,
    keepFeishu, keepGhosts, keepTarget, keepPeople,
  }

  action tick: bool = all {
    day < MAX_DAY,
    day' = day + 1,
    val expires = outcome == Pending and day + 1 >= EXPIRY_DAYS
    all {
      outcome' = if (expires) Expired else outcome,
      localExpired' = (localExpired or expires),
    },
    application' = application, requester' = requester, snapshotRevision' = snapshotRevision,
    requestedDiscount' = requestedDiscount, localCancelled' = localCancelled,
    active' = active, role' = role,
    keepFeishu, keepGhosts, keepTarget,
  }

  action applySpecGuard: bool = {
    val approver = feishuApprover
    val valid = and {
      active.get(requester), active.get(approver),
      role.get(requester) == "seller", role.get(approver) == "manager",
      approver != requester,
      canAccess(role.get(requester), owner, requester),
      stage == Proposal, revision == snapshotRevision,
      not(localCancelled),
    }
    all {
      outcome == Approved, application == NotApplied,
      if (valid) all {
        application' = Applied,
        discount' = requestedDiscount,
        revision' = revision + 1,
        applications' = applications + 1,
        appliedWhileTrashed' = (appliedWhileTrashed or trashed),
        appliedAfterLocalExpiry' = (appliedAfterLocalExpiry or localExpired),
        appliedAfterRevocation' = (appliedAfterRevocation or revokedAfterDecision),
        appliedAfterDecisionDeadline' = (appliedAfterDecisionDeadline or feishuDecidedDay >= EXPIRY_DAYS),
        revokedAfterDecision' = revokedAfterDecision,
      } else all {
        application' = if (revision != snapshotRevision) NotApplied else Blocked,
        discount' = discount, revision' = revision, keepGhosts,
      },
      outcome' = outcome, requester' = requester, snapshotRevision' = snapshotRevision,
      requestedDiscount' = requestedDiscount, localCancelled' = localCancelled, localExpired' = localExpired,
      stage' = stage, owner' = owner, trashed' = trashed,
      keepFeishu, keepPeople,
    }
  }

  action replayApplied: bool = all {
    application == Applied,
    keepRequest, keepFeishu, keepGhosts, keepTarget, keepPeople,
  }

  action editTarget: bool = all {
    stage == Proposal or stage == Qualification,
    revision' = revision + 1,
    stage' = stage, discount' = discount, owner' = owner, trashed' = trashed,
    keepRequest, keepFeishu, keepGhosts, keepPeople,
  }

  action closeTarget(closedStage: Stage): bool = all {
    stage == Proposal,
    stage' = closedStage, revision' = revision + 1,
    discount' = discount, owner' = owner, trashed' = trashed,
    keepRequest, keepFeishu, keepGhosts, keepPeople,
  }

  action trashAccount: bool = all {
    not(trashed), trashed' = true,
    stage' = stage, revision' = revision, discount' = discount, owner' = owner,
    keepRequest, keepFeishu, keepGhosts, keepPeople,
  }

  action restoreAccount: bool = all {
    trashed, active.get(owner), trashed' = false,
    stage' = stage, revision' = revision, discount' = discount, owner' = owner,
    keepRequest, keepFeishu, keepGhosts, keepPeople,
  }

  action reassign(newOwner: str): bool = all {
    newOwner != owner, active.get(newOwner),
    owner' = newOwner,
    stage' = stage, revision' = revision, discount' = discount, trashed' = trashed,
    keepRequest, keepFeishu, keepGhosts, keepPeople,
  }

  action setMembership(actor: str, isActive: bool): bool = all {
    active.get(actor) != isActive,
    active' = active.set(actor, isActive),
    revokedAfterDecision' = (revokedAfterDecision or (not(isActive) and feishuDecision != None)),
    role' = role, day' = day,
    keepRequest, keepFeishu, keepTarget,
    applications' = applications, appliedWhileTrashed' = appliedWhileTrashed,
    appliedAfterLocalExpiry' = appliedAfterLocalExpiry, appliedAfterRevocation' = appliedAfterRevocation,
    appliedAfterDecisionDeadline' = appliedAfterDecisionDeadline,
  }

  action setRole(actor: str, newRole: str): bool = all {
    role.get(actor) != newRole,
    role' = role.set(actor, newRole),
    revokedAfterDecision' = (revokedAfterDecision or (feishuDecision != None and newRole == "none")),
    active' = active, day' = day,
    keepRequest, keepFeishu, keepTarget,
    applications' = applications, appliedWhileTrashed' = appliedWhileTrashed,
    appliedAfterLocalExpiry' = appliedAfterLocalExpiry, appliedAfterRevocation' = appliedAfterRevocation,
    appliedAfterDecisionDeadline' = appliedAfterDecisionDeadline,
  }

  action step = any {
    nondet actor = SELLERS.oneOf()
    nondet requested = Set(1500, 2000).oneOf()
    submit(actor, requested),
    nondet approver = ACTORS.oneOf()
    nondet decision = Set(Approved, Rejected).oneOf()
    feishuDecides(approver, decision),
    deliverDecision,
    cancelLocally,
    tick,
    applySpecGuard,
    replayApplied,
    editTarget,
    nondet closedStage = Set(ClosedWon, ClosedLost).oneOf()
    closeTarget(closedStage),
    trashAccount,
    restoreAccount,
    nondet newOwner = ACTORS.oneOf()
    reassign(newOwner),
    nondet actor = ACTORS.oneOf()
    nondet isActive = Set(true, false).oneOf()
    setMembership(actor, isActive),
    nondet actor = ACTORS.oneOf()
    nondet newRole = Set("seller", "manager", "none").oneOf()
    setRole(actor, newRole),
  }

  val appliedAtMostOnce = applications <= 1
  val appliedDiscountInRange = discount >= 0 and discount <= 2000
  val neverAppliesCancelled = application == Applied implies not(localCancelled)
  val neverAppliesOnTrashedAccount = not(appliedWhileTrashed)
  val neverAppliesAfterLocalExpiry = not(appliedAfterLocalExpiry)
  val neverAppliesAfterRevocation = not(appliedAfterRevocation)
  val neverAppliesLateDecision = not(appliedAfterDecisionDeadline)
  val appliedOnlyFromApproved = application == Applied implies outcome == Approved
}
