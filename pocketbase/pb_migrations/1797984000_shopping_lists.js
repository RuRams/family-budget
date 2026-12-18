/// Family shopping lists with store links and product photos.
migrate((app) => {
  const relation = (name, collectionName, required = false, cascadeDelete = false) => ({
    name,
    type: "relation",
    collectionId: app.findCollectionByNameOrId(collectionName).id,
    required,
    cascadeDelete,
    maxSelect: 1,
  });

  function createBase(name, fields, indexes = []) {
    app.save(new Collection({
      type: "base",
      name,
      fields,
      indexes,
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    }));
  }

  createBase("shopping_stores", [
    relation("household", "households", true, true),
    { name: "name", type: "text", required: true, max: 100 },
    { name: "address", type: "text", max: 255 },
    { name: "notes", type: "text", max: 500 },
    relation("created_by", "users", true),
  ], [
    "CREATE INDEX idx_shopping_stores_household ON shopping_stores (household, name)",
  ]);

  createBase("shopping_items", [
    relation("household", "households", true, true),
    relation("store", "shopping_stores"),
    { name: "name", type: "text", required: true, max: 120 },
    { name: "photo", type: "file", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
    { name: "quantity", type: "number", required: true },
    { name: "unit", type: "text", required: true, max: 24 },
    { name: "unit_price", type: "number" },
    { name: "currency", type: "text", required: true, max: 3 },
    { name: "is_purchased", type: "bool" },
    { name: "notes", type: "text", max: 500 },
    { name: "added_at", type: "date", required: true },
    relation("added_by", "users", true),
  ], [
    "CREATE INDEX idx_shopping_items_household_added ON shopping_items (household, added_at)",
    "CREATE INDEX idx_shopping_items_store ON shopping_items (store)",
    "CREATE INDEX idx_shopping_items_status ON shopping_items (household, is_purchased)",
  ]);
}, (app) => {
  for (const name of ["shopping_items", "shopping_stores"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) { /* already absent */ }
  }
});
