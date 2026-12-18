/// Adds a simple per-store icon glyph.
migrate((app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.add(new TextField({ name: "icon", max: 12 }));
  app.save(stores);
}, (app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.removeByName("icon");
  app.save(stores);
});
