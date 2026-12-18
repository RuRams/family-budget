/// Stores geocoded coordinates for displaying stores on a map and route lookup.
migrate((app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.add(new NumberField({ name: "latitude" }));
  stores.fields.add(new NumberField({ name: "longitude" }));
  app.save(stores);
}, (app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.removeByName("latitude");
  stores.fields.removeByName("longitude");
  app.save(stores);
});
