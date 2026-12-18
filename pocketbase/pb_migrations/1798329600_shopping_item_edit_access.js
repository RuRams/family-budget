/// Allows active family members to edit their shopping items without changing ownership.
migrate((app) => {
  const items = app.findCollectionByNameOrId("shopping_items");
  const member = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.status ?= "active"`;
  items.updateRule = `${member} &&
    @request.body.household:changed = false &&
    @request.body.added_by:changed = false`;
  app.save(items);
}, (app) => {
  // The preceding access repair migration restores the previous update rule.
});
