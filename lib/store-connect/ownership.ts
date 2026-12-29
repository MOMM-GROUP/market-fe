/** True when a confirmed sign-in email is at the store's own domain, such as sam@shop.com for www.shop.com. */
export function emailMatchesStore(email: string | null | undefined, address: string): boolean {
  const domain = email?.split("@").pop()?.toLowerCase()
  if (!domain || !domain.includes(".")) return false
  const host = new URL(address).hostname
  return host === domain || host.endsWith(`.${domain}`)
}
