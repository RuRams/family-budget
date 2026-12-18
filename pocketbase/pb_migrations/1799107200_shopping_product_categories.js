/// Stores a product category on each family shopping item.
migrate((app) => {
  const items = app.findCollectionByNameOrId("shopping_items");
  items.fields.add(new TextField({ name: "product_category", max: 64 }));
  app.save(items);
}, (app) => {
  const items = app.findCollectionByNameOrId("shopping_items");
  items.fields.removeByName("product_category");
  app.save(items);
});
