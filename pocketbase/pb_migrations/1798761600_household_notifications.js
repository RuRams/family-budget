/// Shared in-app activity notifications for household changes.
migrate((app) => {
  const households = app.findCollectionByNameOrId("households");
  const users = app.findCollectionByNameOrId("users");
  const members = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.status ?= "active"`;
  const collection = new Collection({
    type: "base",
    name: "notifications",
    fields: [
      { name: "household", type: "relation", collectionId: households.id, required: true, cascadeDelete: true, maxSelect: 1 },
      { name: "actor", type: "relation", collectionId: users.id, required: true, cascadeDelete: false, maxSelect: 1 },
      { name: "actor_name", type: "text", max: 80 },
      { name: "event_type", type: "select", required: true, maxSelect: 1, values: ["expense", "income", "purchase", "other"] },
      { name: "title", type: "text", required: true, max: 160 },
      { name: "body", type: "text", max: 500 },
      { name: "link", type: "text", max: 255 },
      { name: "read_by", type: "json" },
    ],
    indexes: [],
    listRule: members,
    viewRule: members,
    createRule: `${members} && actor = @request.auth.id`,
    updateRule: `${members} && @request.body.household:changed = false && @request.body.actor:changed = false && @request.body.actor_name:changed = false && @request.body.event_type:changed = false && @request.body.title:changed = false && @request.body.body:changed = false && @request.body.link:changed = false`,
    deleteRule: null,
  });
  app.save(collection);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("notifications")); } catch (_) { /* already absent */ }
});
