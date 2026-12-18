/// Adds the member display label used by the family screen and repairs older installs.
migrate((app) => {
  const members = app.findCollectionByNameOrId("household_members");
  members.fields.add(new TextField({ name: "display_name", max: 80 }));
  app.save(members);
}, (app) => {
  const members = app.findCollectionByNameOrId("household_members");
  members.fields.removeByName("display_name");
  app.save(members);
});
