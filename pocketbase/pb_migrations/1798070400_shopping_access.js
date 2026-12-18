/// Restricts shopping lists and stores to active household members.
migrate((app) => {
  const activeMember = `@request.auth.id != "" &&
    @collection.household_members:active.household = household &&
    @collection.household_members:active.user = @request.auth.id &&
    @collection.household_members:active.status = "active"`;

  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.listRule = activeMember;
  stores.viewRule = activeMember;
  stores.createRule = `${activeMember} && created_by = @request.auth.id`;
  stores.updateRule = `${activeMember} &&
    @request.body.household:changed = false &&
    @request.body.created_by:changed = false`;
  stores.deleteRule = activeMember;
  app.save(stores);

  const items = app.findCollectionByNameOrId("shopping_items");
  const sameHouseholdStore = `(store = "" || store.household = household)`;
  items.listRule = activeMember;
  items.viewRule = activeMember;
  items.createRule = `${activeMember} && added_by = @request.auth.id && ${sameHouseholdStore}`;
  items.updateRule = `${activeMember} &&
    @request.body.household:changed = false &&
    @request.body.added_by:changed = false &&
    ${sameHouseholdStore}`;
  items.deleteRule = activeMember;
  app.save(items);
}, (app) => {
  for (const name of ["shopping_stores", "shopping_items"]) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = null;
    collection.viewRule = null;
    collection.createRule = null;
    collection.updateRule = null;
    collection.deleteRule = null;
    app.save(collection);
  }
});
