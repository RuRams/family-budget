/// Rewrites collection access filters using PocketBase's supported collection shorthand.
migrate((app) => {
  const member = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.status ?= "active"`;

  for (const name of ["wallets", "categories", "transactions", "shopping_stores", "shopping_items"]) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = member;
    collection.viewRule = member;
    if (name === "wallets") {
      collection.createRule = `${member} && owner = @request.auth.id && is_active = true`;
      collection.updateRule = `${member} && @request.body.household:changed = false && @request.body.owner:changed = false`;
    }
    if (name === "transactions") {
      collection.createRule = `${member} && created_by = @request.auth.id && paid_by = @request.auth.id && client_uuid != ""`;
      collection.updateRule = `${member} && @request.body.household:changed = false && @request.body.created_by:changed = false && @request.body.client_uuid:changed = false`;
    }
    if (name === "shopping_stores") {
      collection.createRule = `${member} && created_by = @request.auth.id`;
      collection.updateRule = `${member} && @request.body.household:changed = false && @request.body.created_by:changed = false`;
      collection.deleteRule = member;
    }
    if (name === "shopping_items") {
      const sameHouseholdStore = `(store = "" || store.household = household)`;
      collection.createRule = `${member} && added_by = @request.auth.id && ${sameHouseholdStore}`;
      collection.updateRule = `${member} && @request.body.household:changed = false && @request.body.added_by:changed = false && ${sameHouseholdStore}`;
      collection.deleteRule = member;
    }
    app.save(collection);
  }

  const invitations = app.findCollectionByNameOrId("invitations");
  const owner = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.role ?= "owner" &&
    @collection.household_members.status ?= "active"`;
  invitations.listRule = owner;
  invitations.viewRule = owner;
  app.save(invitations);
}, (app) => {
  // Re-running the earlier access migrations restores the prior rules if needed.
});
