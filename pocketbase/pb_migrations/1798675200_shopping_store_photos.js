/// Allows each shopping store to have a user-uploaded photo.
migrate((app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.add(new FileField({
    name: "photo",
    maxSelect: 1,
    maxSize: 5242880,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  }));
  app.save(stores);
}, (app) => {
  const stores = app.findCollectionByNameOrId("shopping_stores");
  stores.fields.removeByName("photo");
  app.save(stores);
});
