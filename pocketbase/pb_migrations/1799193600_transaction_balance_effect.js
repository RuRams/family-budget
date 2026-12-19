/// Lets historical expenses remain visible without changing a wallet balance.
migrate((app) => {
  const transactions = app.findCollectionByNameOrId("transactions");
  transactions.fields.add(new BoolField({ name: "affects_balance" }));
  app.save(transactions);
  app.db().newQuery("UPDATE transactions SET affects_balance = 1").execute();
}, (app) => {
  const transactions = app.findCollectionByNameOrId("transactions");
  transactions.fields.removeByName("affects_balance");
  app.save(transactions);
});
