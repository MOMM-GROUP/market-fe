import dns from "node:dns"
import https from "node:https"
import net from "node:net"
import { StoreConnectError, type HttpGet, type HttpResponse } from "./types"

// Vendors give us the addresses we fetch, so nothing here may reach a private network.

const MAX_BYTES = 25 * 1024 * 1024
const TIMEOUT_MS = 20_000
const MAX_REDIRECTS = 5

const blocked = new net.BlockList()
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(address, prefix, "ipv4")
}

const publicV6 = new net.BlockList()
publicV6.addSubnet("2000::", 3, "ipv6")
const blockedV6 = new net.BlockList()
// Documentation, Teredo and 6to4 ranges; the last two can carry a private IPv4 address.
blockedV6.addSubnet("2001:db8::", 32, "ipv6")
blockedV6.addSubnet("2001::", 32, "ipv6")
blockedV6.addSubnet("2002::", 16, "ipv6")

export function isPublicAddress(address: string): boolean {
  const family = net.isIP(address)
  if (family === 4) return !blocked.check(address, "ipv4")
  if (family === 6) return publicV6.check(address, "ipv6") && !blockedV6.check(address, "ipv6")
  return false
}

export function assertSafeUrl(value: string): URL {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new StoreConnectError("That doesn't look like a web address.")
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) {
    throw new StoreConnectError("The address has to be a normal https:// link.")
  }
  // Node skips the DNS lookup for literal IP addresses, so refuse them here.
  if (net.isIP(url.hostname.replace(/^\[|\]$/g, ""))) {
    throw new StoreConnectError("Please use your store's web address, not a number.")
  }
  return url
}

// Checking inside the lookup means the address we check is the address we connect to.
const publicLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0)
    if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
      return callback(new Error("Address is not public"), "", 0)
    }
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

function getOnce(url: URL, headers: Record<string, string>): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        lookup: publicLookup,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "User-Agent": "StoreConnect/1.0", "Accept-Encoding": "identity", ...headers },
      },
      (response) => {
        const chunks: Buffer[] = []
        let size = 0
        response.on("data", (chunk: Buffer) => {
          size += chunk.length
          if (size > MAX_BYTES) {
            request.destroy(new StoreConnectError("That file is too big for us to read (over 25 MB)."))
            return
          }
          chunks.push(chunk)
        })
        response.on("error", reject)
        response.on("end", () =>
          resolve({
            status: response.statusCode ?? 0,
            headers: Object.fromEntries(
              Object.entries(response.headers).map(([key, value]) => [key, String(value ?? "")]),
            ),
            body: Buffer.concat(chunks).toString("utf8"),
            url: url.href,
          }),
        )
      },
    )
    request.on("error", reject)
  })
}

export const safeGet: HttpGet = async (value, options = {}) => {
  let url = assertSafeUrl(value)
  let headers = options.headers ?? {}

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let response: HttpResponse
    try {
      response = await getOnce(url, headers)
    } catch (error) {
      if (error instanceof StoreConnectError) throw error
      throw new StoreConnectError(`We couldn't reach ${url.hostname}. Please check the address and try again.`)
    }
    if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.location) return response

    const next = assertSafeUrl(new URL(response.headers.location, url).href)
    // Never pass a store's private key on to a different site.
    if (next.host !== url.host) headers = {}
    url = next
  }
  throw new StoreConnectError("That address keeps redirecting, so we couldn't read it.")
}
