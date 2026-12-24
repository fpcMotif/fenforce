module account {
  pure val ACCOUNTS = Set("accountA", "accountB")
  pure val CONTACTS = Set("contactA", "contactB")
  pure val ACTORS = Set("sellerA", "sellerB", "managerA")
  pure val SELLERS = Set("sellerA", "sellerB")

  var owner: str -> str
  var trashed: str -> bool
  var active: str -> bool
  var contactAccount: str -> str
  var opportunityAccount: str
  var primaryContact: str
  var ownerInactiveWhileTrashed: bool
  var recoveredWithoutReactivation: bool

  pure def canUpdate(actor: str, accountOwner: str): bool =
    actor == "managerA" or actor == accountOwner

  action init = all {
    owner' = Map("accountA" -> "sellerA", "accountB" -> "sellerB"),
    trashed' = ACCOUNTS.mapBy(_ => false),
    active' = ACTORS.mapBy(_ => true),
    contactAccount' = Map("contactA" -> "accountA", "contactB" -> "accountB"),
    opportunityAccount' = "accountA",
    primaryContact' = "contactA",
    ownerInactiveWhileTrashed' = false,
    recoveredWithoutReactivation' = false,
  }

  action unchangedRelations = all {
    contactAccount' = contactAccount, opportunityAccount' = opportunityAccount, primaryContact' = primaryContact,
  }

  action trash(actor: str, target: str): bool = all {
    active.get(actor), canUpdate(actor, owner.get(target)), not(trashed.get(target)),
    trashed' = trashed.set(target, true),
    owner' = owner, active' = active, unchangedRelations,
    ownerInactiveWhileTrashed' = (ownerInactiveWhileTrashed or not(active.get(owner.get(target)))),
    recoveredWithoutReactivation' = recoveredWithoutReactivation,
  }

  action restore(actor: str, target: str): bool = all {
    active.get(actor), canUpdate(actor, owner.get(target)), trashed.get(target),
    active.get(owner.get(target)),
    trashed' = trashed.set(target, false),
    owner' = owner, active' = active, unchangedRelations,
    ownerInactiveWhileTrashed' = ownerInactiveWhileTrashed,
    recoveredWithoutReactivation' = (recoveredWithoutReactivation or ownerInactiveWhileTrashed),
  }

  action reassign(target: str, newOwner: str, allowTrashed: bool): bool = all {
    active.get("managerA"), active.get(newOwner), newOwner != owner.get(target),
    allowTrashed or not(trashed.get(target)),
    owner' = owner.set(target, newOwner),
    trashed' = trashed, active' = active, unchangedRelations,
    ownerInactiveWhileTrashed' = ownerInactiveWhileTrashed,
    recoveredWithoutReactivation' = recoveredWithoutReactivation,
  }

  action offboard(actor: str): bool = all {
    active.get(actor), actor != "managerA",
    active' = active.set(actor, false),
    owner' = owner, trashed' = trashed, unchangedRelations,
    ownerInactiveWhileTrashed' = (ownerInactiveWhileTrashed or ACCOUNTS.exists(a => trashed.get(a) and owner.get(a) == actor)),
    recoveredWithoutReactivation' = recoveredWithoutReactivation,
  }

  action relinkContact(actor: str, contact: str, target: str): bool = all {
    active.get(actor),
    contactAccount.get(contact) != target,
    canUpdate(actor, owner.get(contactAccount.get(contact))),
    canUpdate(actor, owner.get(target)),
    not(trashed.get(target)),
    not(primaryContact == contact and opportunityAccount != target),
    contactAccount' = contactAccount.set(contact, target),
    opportunityAccount' = opportunityAccount, primaryContact' = primaryContact,
    owner' = owner, trashed' = trashed, active' = active,
    ownerInactiveWhileTrashed' = ownerInactiveWhileTrashed,
    recoveredWithoutReactivation' = recoveredWithoutReactivation,
  }

  action setPrimaryContact(actor: str, contact: str): bool = all {
    active.get(actor),
    canUpdate(actor, owner.get(opportunityAccount)),
    contact == "" or contactAccount.get(contact) == opportunityAccount,
    primaryContact' = contact,
    contactAccount' = contactAccount, opportunityAccount' = opportunityAccount,
    owner' = owner, trashed' = trashed, active' = active,
    ownerInactiveWhileTrashed' = ownerInactiveWhileTrashed,
    recoveredWithoutReactivation' = recoveredWithoutReactivation,
  }

  action stepWith(allowTrashedReassign: bool): bool = {
    nondet actor = ACTORS.oneOf()
    nondet target = ACCOUNTS.oneOf()
    nondet newOwner = ACTORS.oneOf()
    nondet contact = CONTACTS.oneOf()
    nondet seller = SELLERS.oneOf()
    any {
      trash(actor, target),
      restore(actor, target),
      reassign(target, newOwner, allowTrashedReassign),
      offboard(seller),
      relinkContact(actor, contact, target),
      setPrimaryContact(actor, contact),
      setPrimaryContact(actor, ""),
    }
  }

  action step = stepWith(true)
  action stepStrict = stepWith(false)

  val primaryContactSameAccount =
    primaryContact == "" or contactAccount.get(primaryContact) == opportunityAccount
  val ownerAlwaysActive = ACCOUNTS.forall(a => active.get(owner.get(a)))
  val offboardedTrashedAccountNeverRecovered = not(recoveredWithoutReactivation)
  val sellerOwnsAccountsOnly = ACCOUNTS.forall(a => owner.get(a) != "")
}
