module opportunity {
  type Stage = Prospecting | Qualification | Proposal | ClosedWon | ClosedLost

  pure val AMOUNTS = Set(0, 1, 5000, 10000)
  pure val DISCOUNTS = Set(0, 1, 1500, 2000)

  pure def netAmount(amount: int, discount: int): int =
    (2 * amount * (10000 - discount) + 10000) / 20000

  pure def isClosed(s: Stage): bool = s == ClosedWon or s == ClosedLost

  pure def forwardAllowed(source: Stage, target: Stage): bool = or {
    source == Prospecting and target == Qualification,
    source == Qualification and target == Proposal,
    source == Proposal and target == ClosedWon,
    source == Proposal and target == ClosedLost,
    source == Qualification and target == ClosedLost,
  }

  var stage: Stage
  var hasCloseDate: bool
  var amount: int
  var discount: int
  var revision: int

  action create(s: Stage, d: bool, a: int): bool = all {
    stage' = s,
    hasCloseDate' = d,
    amount' = a,
    discount' = 0,
    revision' = 1,
  }

  action init = {
    nondet d = Set(true, false).oneOf()
    nondet a = AMOUNTS.oneOf()
    create(Prospecting, d, a)
  }

  action initAnyStage = {
    nondet s = Set(Prospecting, Qualification, Proposal, ClosedWon, ClosedLost).oneOf()
    nondet d = Set(true, false).oneOf()
    nondet a = AMOUNTS.oneOf()
    create(s, d, a)
  }

  action updateAmount(a: int): bool = all {
    a != amount,
    amount' = a,
    revision' = revision + 1,
    stage' = stage, hasCloseDate' = hasCloseDate, discount' = discount,
  }

  action setCloseDate(d: bool): bool = all {
    d != hasCloseDate,
    hasCloseDate' = d,
    revision' = revision + 1,
    stage' = stage, amount' = amount, discount' = discount,
  }

  action transition(target: Stage): bool = all {
    forwardAllowed(stage, target),
    (target == Proposal or target == ClosedWon) implies hasCloseDate,
    target == ClosedWon implies netAmount(amount, discount) > 0,
    stage' = target,
    revision' = revision + 1,
    hasCloseDate' = hasCloseDate, amount' = amount, discount' = discount,
  }

  action applyDiscount(d: int): bool = all {
    stage == Proposal,
    discount' = d,
    revision' = revision + 1,
    stage' = stage, hasCloseDate' = hasCloseDate, amount' = amount,
  }

  action step = any {
    nondet a = AMOUNTS.oneOf()
    updateAmount(a),
    nondet d = Set(true, false).oneOf()
    setCloseDate(d),
    nondet s = Set(Qualification, Proposal, ClosedWon, ClosedLost).oneOf()
    transition(s),
    nondet d = DISCOUNTS.oneOf()
    applyDiscount(d),
  }

  val proposalOrWonHasCloseDate = (stage == Proposal or stage == ClosedWon) implies hasCloseDate
  val closedWonHasPositiveNet = stage == ClosedWon implies netAmount(amount, discount) > 0
  val discountInRange = discount >= 0 and discount <= 2000
  val netNeverExceedsAmount = netAmount(amount, discount) <= amount
  val positiveAmountKeepsPositiveNet = amount > 0 implies netAmount(amount, discount) > 0
}
