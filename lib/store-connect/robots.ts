import type { HttpGet } from "./types"

/** Applies a robots.txt file for "all robots": the longest matching rule wins, and allow wins a tie. */
export function isAllowed(robots: string, path: string): boolean {
  const rules: { allow: boolean; pattern: string }[] = []
  let applies = false
  let inAgentLines = false

  for (const raw of robots.split(/\r?\n/)) {
    const match = raw.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i)
    if (!match) continue
    const field = match[1].toLowerCase()
    if (field === "user-agent") {
      if (!inAgentLines) applies = false
      if (match[2] === "*") applies = true
      inAgentLines = true
    } else if (field === "allow" || field === "disallow") {
      inAgentLines = false
      if (applies && match[2]) rules.push({ allow: field === "allow", pattern: match[2] })
    }
  }

  let best: { allow: boolean; pattern: string } | null = null
  for (const rule of rules) {
    if (!matches(rule.pattern, path)) continue
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow)
    ) {
      best = rule
    }
  }
  return best ? best.allow : true
}

// Walks the pattern piece by piece rather than building a regex, which a hostile file could make very slow.
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$")
  const pieces = (anchored ? pattern.slice(0, -1) : pattern).split("*")
  if (!path.startsWith(pieces[0])) return false
  let position = pieces[0].length
  if (pieces.length === 1) return !anchored || position === path.length

  for (let i = 1; i < pieces.length; i++) {
    if (anchored && i === pieces.length - 1) {
      return path.endsWith(pieces[i]) && path.length - pieces[i].length >= position
    }
    const found = path.indexOf(pieces[i], position)
    if (found === -1) return false
    position = found + pieces[i].length
  }
  return true
}

export async function loadRobots(get: HttpGet, origin: string): Promise<(path: string) => boolean> {
  const response = await get(`${origin}/robots.txt`)
  if (response.status >= 200 && response.status < 300) return (path) => isAllowed(response.body, path)
  // No robots.txt means no rules. A refusal or a server error means we stay out.
  const missing = response.status === 404 || response.status === 410
  return () => missing
}
