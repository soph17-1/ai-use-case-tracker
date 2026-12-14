export function getVerifiedIdentity(auth) {
  const sessionUserId = auth?.session?.user?.id
  const authUserId = auth?.user?.id
  const profileId = auth?.profile?.id
  const role = auth?.profile?.role

  if (
    auth?.status !== 'authenticated'
    || typeof sessionUserId !== 'string'
    || !sessionUserId
    || authUserId !== sessionUserId
    || profileId !== sessionUserId
    || !['employee', 'manager'].includes(role)
  ) return null

  return { id: sessionUserId, role, profile: auth.profile }
}

export function getWorkspacePath(role) {
  if (role === 'employee') return '/employee'
  if (role === 'manager') return '/manager'
  return null
}
