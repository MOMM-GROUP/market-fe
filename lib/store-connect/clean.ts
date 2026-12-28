const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }

/** Turns a store's HTML description into plain text. The result is still untrusted: render it as text. */
export function toText(html: unknown): string | null {
  if (typeof html !== "string") return null
  const text = html
    .slice(0, 50_000)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : " "
    })
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim()
  return text ? text.slice(0, 10_000) : null
}

export function toLink(value: unknown): string | null {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value.trim())
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null
  } catch {
    return null
  }
}

/** Reads "19.99", "19.99 USD", "USD 19.99", "$1,299.00" or "19,99 EUR". */
export function toPrice(value: unknown): { price: number | null; currency: string | null } {
  if (value === null || value === undefined) return { price: null, currency: null }
  const text = String(value)
  const currency = text.match(/\b[A-Z]{3}\b/)?.[0] ?? null
  let digits = text.match(/\d[\d.,]*/)?.[0] ?? ""
  digits = /,\d{1,2}$/.test(digits) ? digits.replace(/\./g, "").replace(",", ".") : digits.replace(/,/g, "")
  const price = Number.parseFloat(digits)
  return { price: Number.isFinite(price) ? price : null, currency }
}

export function toStringOrNull(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null
  return String(value).trim() || null
}
