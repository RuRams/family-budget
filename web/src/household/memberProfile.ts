type MemberProfile = { display_name?: string; avatar_filename?: string }

export function memberProfileChanges(member: MemberProfile, displayName: string, avatarFilename: string): MemberProfile {
  const changes: MemberProfile = {}
  if ((member.display_name ?? '') !== displayName) changes.display_name = displayName
  if (member.avatar_filename !== undefined && member.avatar_filename !== avatarFilename) changes.avatar_filename = avatarFilename
  return changes
}
