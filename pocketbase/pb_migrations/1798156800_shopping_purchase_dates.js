/// Adds planned and completed shopping dates to each cart item.
migrate((app) => {
  const items = app.findCollectionByNameOrId("shopping_items");
  items.fields.add(new DateField({ name: "planned_purchase_date" }));
  items.fields.add(new DateField({ name: "purchased_at" }));
  app.save(items);
}, (app) => {
  const items = app.findCollectionByNameOrId("shopping_items");
  items.fields.removeByName("planned_purchase_date");
  items.fields.removeByName("purchased_at");
  app.save(items);
});
