/// Allows active household members to create and manage household categories.
migrate((app) => {
  const categories = app.findCollectionByNameOrId("categories");
  const member = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.status ?= "active"`;
  categories.listRule = member;
  categories.viewRule = member;
  categories.createRule = `${member} && @request.body.household = household`;
  categories.updateRule = `${member} && @request.body.household:changed = false`;
  categories.deleteRule = member;
  app.save(categories);
}, (app) => {
  const categories = app.findCollectionByNameOrId("categories");
  categories.createRule = null;
  categories.updateRule = null;
  categories.deleteRule = null;
  app.save(categories);
});
