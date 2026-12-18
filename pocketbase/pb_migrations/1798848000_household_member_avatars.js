/// Stores the current avatar filename on each member record for safe family display.
migrate((app) => {
  const members = app.findCollectionByNameOrId("household_members");
  try {
    members.fields.getByName("avatar_filename");
  } catch (_) {
    members.fields.add(new TextField({ name: "avatar_filename", max: 255 }));
  }

  members.updateRule = `@request.auth.id != "" && user = @request.auth.id && status = "active" &&
    @request.body.household:changed = false &&
    @request.body.user:changed = false &&
    @request.body.role:changed = false &&
    @request.body.status:changed = false &&
    @request.body.joined_at:changed = false`;
  app.save(members);
}, (app) => {
  const members = app.findCollectionByNameOrId("household_members");
  members.updateRule = null;
  try {
    members.fields.removeByName("avatar_filename");
  } catch (_) {}
  app.save(members);
});
