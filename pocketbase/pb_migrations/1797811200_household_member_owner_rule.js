/// Uses the household relation directly to authorize the owner's first membership.
migrate((app) => {
  const members = app.findCollectionByNameOrId("household_members");
  members.createRule = `@request.auth.id != "" &&
    user = @request.auth.id &&
    status = "active" &&
    (
      (role = "owner" && household.owner = @request.auth.id) ||
      (role = "member" &&
       @collection.invitations:invite.household = @request.body.household &&
       @collection.invitations:invite.email:lower = @request.auth.email:lower &&
       @collection.invitations:invite.status = "pending" &&
       @collection.invitations:invite.expires_at > @now &&
       @collection.invitations:invite.token_hash = @request.body.invite_token_hash)
    )`;
  app.save(members);
}, (app) => {
  // Restore the previous rule shape; access remains limited to self and valid invites.
  const members = app.findCollectionByNameOrId("household_members");
  members.createRule = `@request.auth.id != "" &&
    user = @request.auth.id && status = "active" &&
    ((role = "owner" && household.owner = @request.auth.id) ||
     (role = "member" && @collection.invitations:invite.household = @request.body.household &&
      @collection.invitations:invite.email:lower = @request.auth.email:lower &&
      @collection.invitations:invite.status = "pending" &&
      @collection.invitations:invite.expires_at > @now &&
      @collection.invitations:invite.token_hash = @request.body.invite_token_hash))`;
  app.save(members);
});
