/// Enables household creation, active-member visibility, and email-bound invitations.
/// Financial collections remain locked until their rules and relations are implemented.

migrate((app) => {
  const households = app.findCollectionByNameOrId("households");
  households.listRule = `@request.auth.id != "" && (
    owner = @request.auth.id ||
    (@collection.household_members.household ?= id &&
     @collection.household_members.user ?= @request.auth.id &&
     @collection.household_members.status ?= "active")
  )`;
  households.viewRule = households.listRule;
  households.createRule = `@request.auth.id != "" &&
    owner = @request.auth.id &&
    @request.body.owner = @request.auth.id &&
    is_active = true`;
  households.updateRule = `@request.auth.id != "" &&
    owner = @request.auth.id &&
    @request.body.owner:changed = false`;
  app.save(households);

  const members = app.findCollectionByNameOrId("household_members");
  try {
    members.fields.getByName("display_name");
  } catch (_) {
    members.fields.add(new TextField({ name: "display_name", max: 80 }));
  }
  members.listRule = `@request.auth.id != "" && status = "active" &&
    (user = @request.auth.id || household.owner = @request.auth.id)`;
  members.viewRule = members.listRule;
  members.createRule = `@request.auth.id != "" &&
    user = @request.auth.id &&
    status = "active" &&
    (
      (role = "owner" &&
       household.owner = @request.auth.id) ||
      (role = "member" &&
       @collection.invitations:invite.household = @request.body.household &&
       @collection.invitations:invite.email:lower = @request.auth.email:lower &&
       @collection.invitations:invite.status = "pending" &&
       @collection.invitations:invite.expires_at > @now &&
       @collection.invitations:invite.token_hash = @request.body.invite_token_hash)
    )`;
  app.save(members);

  const invitations = app.findCollectionByNameOrId("invitations");
  const ownerMembership = `@collection.household_members:owner.household = household &&
    @collection.household_members:owner.user = @request.auth.id &&
    @collection.household_members:owner.role = "owner" &&
    @collection.household_members:owner.status = "active"`;
  invitations.listRule = `@request.auth.id != "" && ${ownerMembership}`;
  invitations.viewRule = invitations.listRule;
  invitations.createRule = `@request.auth.id != "" &&
    invited_by = @request.auth.id &&
    status = "pending" &&
    expires_at > @now &&
    token_hash != "" &&
    ${ownerMembership}`;
  invitations.updateRule = `@request.auth.id != "" && (
    (${ownerMembership} &&
     @request.body.email:changed = false &&
     @request.body.household:changed = false &&
     @request.body.invited_by:changed = false &&
     @request.body.token_hash:changed = false &&
     @request.body.expires_at:changed = false) ||
    (email:lower = @request.auth.email:lower &&
     status = "pending" &&
     expires_at > @now &&
     @request.body.status = "accepted" &&
     @request.body.token_hash = token_hash &&
     @request.body.email:changed = false &&
     @request.body.household:changed = false &&
     @request.body.invited_by:changed = false &&
     @request.body.expires_at:changed = false)
  )`;
  app.save(invitations);
}, (app) => {
  const locked = ["households", "household_members", "invitations"];
  for (const name of locked) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = null;
    collection.viewRule = null;
    collection.createRule = null;
    collection.updateRule = null;
    collection.deleteRule = null;
    app.save(collection);
  }
});
