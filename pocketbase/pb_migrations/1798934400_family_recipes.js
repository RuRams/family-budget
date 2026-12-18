/// Stores household recipes with ingredient snapshots from the shared shopping list.
migrate((app) => {
  const households = app.findCollectionByNameOrId("households");
  const users = app.findCollectionByNameOrId("users");
  const member = `@request.auth.id != "" &&
    @collection.household_members.household ?= household &&
    @collection.household_members.user ?= @request.auth.id &&
    @collection.household_members.status ?= "active"`;

  app.save(new Collection({
    type: "base",
    name: "recipes",
    fields: [
      { name: "household", type: "relation", collectionId: households.id, required: true, cascadeDelete: true, maxSelect: 1 },
      { name: "name", type: "text", required: true, max: 120 },
      { name: "description", type: "text", max: 1000 },
      { name: "servings", type: "number", required: true },
      { name: "ingredients", type: "json", required: true },
      { name: "created_by", type: "relation", collectionId: users.id, required: true, maxSelect: 1 },
    ],
    indexes: ["CREATE INDEX idx_recipes_household_name ON recipes (household, name)"],
    listRule: member,
    viewRule: member,
    createRule: `${member} && created_by = @request.auth.id`,
    updateRule: `${member} && @request.body.household:changed = false && @request.body.created_by:changed = false`,
    deleteRule: member,
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("recipes")); } catch (_) { /* already absent */ }
});
