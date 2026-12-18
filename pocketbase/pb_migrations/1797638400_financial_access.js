/// Enables member-scoped wallet and transaction entry after household access is installed.
/// Categories remain read-only here; custom category management can be enabled separately.
migrate((app) => {
  const activeMember = `@request.auth.id != "" &&
    @collection.household_members:active.household = household &&
    @collection.household_members:active.user = @request.auth.id &&
    @collection.household_members:active.status = "active"`;

  const wallets = app.findCollectionByNameOrId("wallets");
  wallets.listRule = activeMember;
  wallets.viewRule = activeMember;
  wallets.createRule = `${activeMember} && owner = @request.auth.id && is_active = true`;
  wallets.updateRule = `${activeMember} && @request.body.household:changed = false && @request.body.owner:changed = false`;
  app.save(wallets);

  const categories = app.findCollectionByNameOrId("categories");
  categories.listRule = activeMember;
  categories.viewRule = activeMember;
  app.save(categories);

  const transactions = app.findCollectionByNameOrId("transactions");
  transactions.listRule = activeMember;
  transactions.viewRule = activeMember;
  transactions.createRule = `${activeMember} && created_by = @request.auth.id && paid_by = @request.auth.id && client_uuid != ""`;
  transactions.updateRule = `${activeMember} &&
    @request.body.household:changed = false &&
    @request.body.created_by:changed = false &&
    @request.body.client_uuid:changed = false`;
  app.save(transactions);
}, (app) => {
  for (const name of ["wallets", "categories", "transactions"]) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = null;
    collection.viewRule = null;
    collection.createRule = null;
    collection.updateRule = null;
    collection.deleteRule = null;
    app.save(collection);
  }
});
