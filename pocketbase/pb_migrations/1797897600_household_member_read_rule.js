/// Removes unsupported self-collection aliasing from household member list/view rules.
migrate((app) => {
  const members = app.findCollectionByNameOrId("household_members");
  const rule = `@request.auth.id != "" && status = "active" &&
    (user = @request.auth.id || household.owner = @request.auth.id)`;
  members.listRule = rule;
  members.viewRule = rule;
  app.save(members);
}, (app) => {
  const members = app.findCollectionByNameOrId("household_members");
  const rule = `@request.auth.id != "" &&
    @collection.household_members:active.household = household &&
    @collection.household_members:active.user = @request.auth.id &&
    @collection.household_members:active.status = "active"`;
  members.listRule = rule;
  members.viewRule = rule;
  app.save(members);
});
