/**
 * Which local identity this tab uses. `?as=<name>` lets two identities run in one browser
 * (split-screen demo: `?as=renter` and `?as=owner`); default is `main`.
 */
export function identityName(search = typeof location === 'undefined' ? '' : location.search): string {
  const as = new URLSearchParams(search).get('as') ?? 'main'
  return /^[A-Za-z0-9-]{1,24}$/.test(as) ? as : 'main'
}
export const profileStorageKey = (name = identityName()) => `locare-${name}`
export const apiKeyStorageKey = (name = identityName()) => `locare-${name}:apiKey`
