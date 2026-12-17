
/// Family Budget — initial schema migration for PocketBase 0.40.x
/// Extends the built-in users collection instead of creating a duplicate.
/// All application collections are API-locked until access rules are tested.

migrate((app) => {
  // Extend PocketBase's existing built-in users auth collection.
  const users = app.findCollectionByNameOrId("users");

  users.fields.add(
    new TextField({
      name: "display_name",
      required: true,
      max: 80,
    }),
    new FileField({
      name: "avatar",
      maxSelect: 1,
      maxSize: 5242880,
      mimeTypes: ["image/jpeg", "image/png", "image/webp"],
    }),
    new TextField({
      name: "preferred_currency",
      max: 3,
    }),
    new TextField({
      name: "timezone",
      max: 64,
    })
  );

  users.indexes.push(
    "CREATE INDEX idx_users_display_name ON users (display_name)"
  );

  app.save(users);

  function relation(name, collectionName, required = false, cascadeDelete = false, maxSelect = 1) {
    return {
      name,
      type: "relation",
      collectionId: app.findCollectionByNameOrId(collectionName).id,
      required,
      cascadeDelete,
      maxSelect,
    };
  }

  function createBase(name, fields, indexes = []) {
    const collection = new Collection({
      type: "base",
      name,
      fields,
      indexes,
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });

    app.save(collection);
  }

  createBase("households", [
    { name: "name", type: "text", required: true, max: 100 },
    relation("owner", "users", true),
    { name: "base_currency", type: "text", required: true, max: 3 },
    { name: "timezone", type: "text", required: true, max: 64 },
    { name: "default_report_currency", type: "text", max: 3 },
    { name: "is_active", type: "bool" },
  ], [
    "CREATE INDEX idx_households_owner ON households (owner)"
  ]);

  createBase("household_members", [
    relation("household", "households", true, true),
    relation("user", "users", true),
    { name: "role", type: "select", required: true, maxSelect: 1, values: ["owner", "member"] },
    { name: "status", type: "select", required: true, maxSelect: 1, values: ["active", "pending", "revoked"] },
    { name: "joined_at", type: "date" },
  ], [
    "CREATE UNIQUE INDEX idx_household_members_unique ON household_members (household, user)",
    "CREATE INDEX idx_household_members_user ON household_members (user)",
  ]);

  createBase("categories", [
    relation("household", "households", true, true),
    { name: "name", type: "text", required: true, max: 80 },
    { name: "icon", type: "text", max: 40 },
    { name: "color", type: "text", max: 20 },
    { name: "operation_type", type: "select", required: true, maxSelect: 1, values: ["expense", "income"] },
    { name: "is_default", type: "bool" },
    { name: "sort_order", type: "number" },
  ], [
    "CREATE INDEX idx_categories_household ON categories (household)"
  ]);

  createBase("wallets", [
    relation("household", "households", true, true),
    { name: "name", type: "text", required: true, max: 80 },
    { name: "currency", type: "text", required: true, max: 3 },
    { name: "wallet_type", type: "select", required: true, maxSelect: 1, values: ["cash", "bank", "other"] },
    relation("owner", "users"),
    { name: "opening_balance", type: "number" },
    { name: "opening_balance_date", type: "date" },
    { name: "is_shared", type: "bool" },
    { name: "is_active", type: "bool" },
  ], [
    "CREATE INDEX idx_wallets_household ON wallets (household)"
  ]);

  createBase("exchange_locations", [
    relation("household", "households", true, true),
    { name: "name", type: "text", required: true, max: 120 },
    { name: "location_type", type: "select", required: true, maxSelect: 1, values: ["exchange_office", "jewelry", "bank", "other"] },
    { name: "address", type: "text", max: 255 },
    { name: "notes", type: "text", max: 1000 },
    { name: "is_favorite", type: "bool" },
  ], [
    "CREATE INDEX idx_exchange_locations_household ON exchange_locations (household)"
  ]);

  createBase("transactions", [
    relation("household", "households", true, true),
    { name: "client_uuid", type: "text", required: true, max: 64 },
    relation("created_by", "users", true),
    relation("paid_by", "users"),
    { name: "type", type: "select", required: true, maxSelect: 1, values: ["expense", "income", "refund", "currency_exchange"] },
    { name: "title", type: "text", required: true, max: 160 },
    { name: "description", type: "text", max: 2000 },
    { name: "amount", type: "number", required: true },
    { name: "currency", type: "text", required: true, max: 3 },
    { name: "to_amount", type: "number" },
    { name: "to_currency", type: "text", max: 3 },
    { name: "exchange_rate", type: "number" },
    { name: "fee_amount", type: "number" },
    { name: "fee_currency", type: "text", max: 3 },
    { name: "base_amount", type: "number" },
    { name: "base_currency", type: "text", max: 3 },
    relation("category", "categories"),
    relation("wallet", "wallets"),
    relation("source_wallet", "wallets"),
    relation("destination_wallet", "wallets"),
    relation("exchange_location", "exchange_locations"),
    { name: "is_shared", type: "bool" },
    { name: "occurred_at", type: "date", required: true },
    { name: "client_created_at", type: "date" },
    { name: "client_timezone", type: "text", max: 64 },
    { name: "receipt", type: "file", maxSelect: 1, maxSize: 10485760, mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] },
    { name: "client_version", type: "number" },
  ], [
    "CREATE UNIQUE INDEX idx_transactions_client_uuid ON transactions (client_uuid)",
    "CREATE INDEX idx_transactions_household_date ON transactions (household, occurred_at)",
    "CREATE INDEX idx_transactions_paid_by ON transactions (paid_by)",
    "CREATE INDEX idx_transactions_type ON transactions (type)",
  ]);

  createBase("fx_rates", [
    relation("household", "households", true, true),
    { name: "from_currency", type: "text", required: true, max: 3 },
    { name: "to_currency", type: "text", required: true, max: 3 },
    { name: "rate", type: "number", required: true },
    { name: "rate_source", type: "select", required: true, maxSelect: 1, values: ["manual", "api", "exchange_transaction"] },
    { name: "effective_at", type: "date", required: true },
    relation("recorded_by", "users"),
  ], [
    "CREATE INDEX idx_fx_rates_pair_date ON fx_rates (household, from_currency, to_currency, effective_at)"
  ]);

  createBase("budgets", [
    relation("household", "households", true, true),
    relation("category", "categories"),
    { name: "name", type: "text", required: true, max: 100 },
    { name: "amount", type: "number", required: true },
    { name: "currency", type: "text", required: true, max: 3 },
    { name: "period", type: "select", required: true, maxSelect: 1, values: ["daily", "weekly", "monthly"] },
    { name: "start_date", type: "date" },
    { name: "enabled", type: "bool" },
    { name: "notify_at_percent", type: "number" },
  ], [
    "CREATE INDEX idx_budgets_household ON budgets (household)"
  ]);

  createBase("invitations", [
    relation("household", "households", true, true),
    { name: "email", type: "email", required: true },
    relation("invited_by", "users", true),
    { name: "token_hash", type: "text", required: true, max: 128 },
    { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "accepted", "expired", "revoked"] },
    { name: "expires_at", type: "date", required: true },
  ], [
    "CREATE INDEX idx_invitations_email_status ON invitations (email, status)"
  ]);

  createBase("push_subscriptions", [
    relation("user", "users", true, true),
    relation("household", "households", true, true),
    { name: "endpoint", type: "url", required: true },
    { name: "p256dh", type: "text", required: true, max: 512 },
    { name: "auth_key", type: "text", required: true, max: 512 },
    { name: "device_label", type: "text", max: 120 },
    { name: "is_active", type: "bool" },
  ], [
    "CREATE UNIQUE INDEX idx_push_endpoint ON push_subscriptions (endpoint)"
  ]);

  createBase("report_settings", [
    relation("household", "households", true, true),
    { name: "daily_enabled", type: "bool" },
    { name: "daily_time", type: "text", max: 5 },
    { name: "weekly_enabled", type: "bool" },
    { name: "weekly_day", type: "number" },
    { name: "weekly_time", type: "text", max: 5 },
    { name: "monthly_enabled", type: "bool" },
    { name: "monthly_day", type: "number" },
    { name: "monthly_time", type: "text", max: 5 },
    { name: "timezone", type: "text", required: true, max: 64 },
    { name: "base_currency", type: "text", required: true, max: 3 },
    { name: "formats", type: "json" },
    { name: "recipient_emails", type: "json" },
  ], [
    "CREATE UNIQUE INDEX idx_report_settings_household ON report_settings (household)"
  ]);

  createBase("report_history", [
    relation("household", "households", true, true),
    { name: "report_type", type: "select", required: true, maxSelect: 1, values: ["daily", "weekly", "monthly"] },
    { name: "period_start", type: "date", required: true },
    { name: "period_end", type: "date", required: true },
    { name: "generated_at", type: "date" },
    { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "generated", "sent", "failed"] },
    { name: "recipients", type: "json" },
    { name: "xlsx_file", type: "file", maxSelect: 1, maxSize: 20971520 },
    { name: "pdf_file", type: "file", maxSelect: 1, maxSize: 20971520 },
    { name: "error_message", type: "text", max: 2000 },
    { name: "idempotency_key", type: "text", required: true, max: 160 },
  ], [
    "CREATE UNIQUE INDEX idx_report_history_idempotency ON report_history (idempotency_key)"
  ]);

}, (app) => {
  // Roll back only collections created by this migration.
  // The built-in users collection must never be deleted.
  const names = [
    "report_history",
    "report_settings",
    "push_subscriptions",
    "invitations",
    "budgets",
    "fx_rates",
    "transactions",
    "exchange_locations",
    "wallets",
    "categories",
    "household_members",
    "households"
  ];

  for (const name of names) {
    try {
      const collection = app.findCollectionByNameOrId(name);
      app.delete(collection);
    } catch (_) {
      // Collection was not created; continue rollback.
    }
  }

});
