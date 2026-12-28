import { FABRICS, dropped } from "/fabrics.js"
/* global SEASON, COLORS */
const $ = (id) => document.getElementById(id)
const KEY = "momm-secondhand"
const S = { noBrands: [], noFabrics: [], onlyFabrics: [], needFabric: false, season: "", color: "", size: "", max: 0, sites: [] }
try {
  Object.assign(S, JSON.parse(localStorage.getItem(KEY)))
} catch (e) {}
S.sites = []
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S))
  } catch (e) {}
}
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...kids)
  return e
}
let items = [], shown = 48

// ---- colors: same distance and swatches as the main page
const lab = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92))
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const far = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))
const NAMED = Object.entries(COLORS).flatMap(([n, hs]) => hs.map((h) => [n, h]))
const colorName = (h) => NAMED.reduce((best, c) => (far(h, c[1]) < far(h, best[1]) ? c : best))[0]
const colorOk = (i) =>
  (!S.season || i.colors.some(([, h]) => SEASON[S.season].some((s) => far(h, s) < 11))) &&
  (!S.color || i.colors.some(([, h]) => colorName(h) === S.color))

const money = (i) => {
  if (i.price == null) return "Price not listed"
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: i.currency }).format(i.price)
  } catch (e) {
    return `${i.price} ${i.currency}`
  }
}

function card(i) {
  const pic = el("div", { className: "pic" })
  const name = () => pic.replaceChildren(el("span", { textContent: i.brand || i.site }))
  if (i.image) pic.append(el("img", { src: i.image, alt: "", loading: "lazy", onerror: name }))
  else name()
  const title = i.url ? el("a", { href: i.url, target: "_blank", rel: "noopener noreferrer", textContent: i.title }) : el("b", { textContent: i.title })
  const c = el("article", { className: "p" }, pic, title,
    el("small", { className: "mu", textContent: [i.brand || "Brand not given", i.size && `size ${i.size}`, i.condition].filter(Boolean).join(", ") }),
    el("small", { textContent: i.fabrics.length ? i.fabrics.join(", ") + (i.fabricListed ? "" : " (from the title)") : "Fabric not given" }),
    el("div", { className: "r" }, el("span", { textContent: money(i) }), el("span", { textContent: i.site })))
  if (i.brand) c.append(el("button", { type: "button", textContent: `Never show ${i.brand}`, onclick: () => addBrands(i.brand) }))
  return c
}

function draw() {
  const why = { brand: 0, fabric: 0, unknown: 0, other: 0 }
  const keep = items.filter((i) => {
    const r = dropped(i, S) || (colorOk(i) ? null : "other")
    if (r) why[r]++
    return !r
  })
  if (S.sort) keep.sort((a, b) => (S.sort === "lo" ? 1 : -1) * ((a.price ?? (S.sort === "lo" ? 1e9 : -1)) - (b.price ?? (S.sort === "lo" ? 1e9 : -1))))
  $("cnt").textContent = items.length ? `${keep.length} of ${items.length} listings` : ""
  const parts = [[why.brand, "by brand"], [why.fabric, "by fabric"], [why.unknown, "because the seller didn't list the fabric"], [why.other, "by your other filters"]].filter(([n]) => n)
  $("why").textContent = parts.length ? `Left out: ${parts.map(([n, t]) => `${n} ${t}`).join(", ")}.` : ""
  $("grid").replaceChildren(...keep.slice(0, shown).map(card))
  $("more").hidden = keep.length <= shown
  $("bs").replaceChildren(...S.noBrands.map((b) => el("button", { type: "button", textContent: `${b} ×`, ariaLabel: `Allow ${b} again`, onclick() {
    S.noBrands = S.noBrands.filter((x) => x !== b)
    change()
  } })))
}
const change = () => {
  shown = 48
  save()
  draw()
}
function addBrands(text) {
  for (const b of text.split(",").map((x) => x.trim()).filter(Boolean))
    if (!S.noBrands.some((x) => x.toLowerCase() === b.toLowerCase())) S.noBrands.push(b)
  change()
}

// ---- filters
$("fab").append(el("h3", { textContent: "Fabric", style: "margin:0" }), el("b", { textContent: "Never" }), el("b", { textContent: "Only" }))
for (const f of Object.keys(FABRICS)) {
  const box = (list, other, label) => el("input", { type: "checkbox", checked: S[list].includes(f), ariaLabel: `${label} ${f}`, onchange(e) {
    S[list] = S[list].filter((x) => x !== f)
    if (e.target.checked) {
      S[list].push(f)
      S[other] = S[other].filter((x) => x !== f)
      pair[list === "noFabrics" ? 1 : 0].checked = false
    }
    change()
  } })
  const pair = [box("noFabrics", "onlyFabrics", "Never"), box("onlyFabrics", "noFabrics", "Only")]
  $("fab").append(el("span", { textContent: f }), ...pair)
}
for (const [id, names] of [["season", SEASON], ["color", COLORS]]) $(id).append(...Object.keys(names).map((n) => el("option", { textContent: n })))
$("need").checked = S.needFabric
for (const id of ["season", "color", "size", "max"]) {
  $(id).value = S[id] || ""
  $(id).oninput = () => {
    S[id] = id === "max" ? Number($(id).value) || 0 : $(id).value
    change()
  }
}
$("sort").onchange = () => {
  S.sort = $("sort").value
  change()
}
$("sort").value = S.sort || ""
$("need").onchange = () => {
  S.needFabric = $("need").checked
  change()
}
$("nob").onsubmit = (e) => {
  e.preventDefault()
  addBrands($("b").value)
  $("b").value = ""
}
$("more").onclick = () => {
  shown += 48
  draw()
}
$("fb").onclick = () => {
  const open = $("side").style.display === "none"
  $("side").style.display = open ? "block" : "none"
  $("fb").textContent = open ? "Hide filters" : "Show filters"
  $("fb").ariaExpanded = open
}

// ---- searching
function show(r) {
  items = r.items
  shown = 48
  S.sites = []
  $("sitebox").hidden = r.sites.length < 2
  $("sites").replaceChildren(...r.sites.map(({ site, count }) => el("label", { className: "ck" }, el("input", { type: "checkbox", onchange(e) {
    S.sites = e.target.checked ? [...S.sites, site] : S.sites.filter((x) => x !== site)
    change()
  } }), `${site} (${count})`)))
  const box = el("div", { className: "box" })
  const failed = r.sites.filter((s) => s.failed).map((s) => s.site)
  if (r.sample) box.append(el("p", { textContent: "These listings are made up so you can try the filters. None are for sale.", style: "margin:0" }))
  else if (!r.sites.length)
    box.append(el("h3", { textContent: "No secondhand sites are connected yet" }), el("p", { textContent: "This page fills in once eBay or a site's product feed is connected. Until then you can try the filters on made-up listings." }),
      el("button", { type: "button", textContent: "Try it with made-up listings", onclick: () => load("sample=1") }))
  else if (failed.length) box.append(el("p", { textContent: `${failed.join(" and ")} didn't answer. Try the search again in a minute.`, style: "margin:0" }))
  else if (!items.length && $("q").value) box.append(el("p", { textContent: "Nothing found. Try fewer words.", style: "margin:0" }))
  $("msg").replaceChildren(...(box.childNodes.length ? [box] : []))
  draw()
}
let turn = 0
async function load(query) {
  const mine = ++turn
  $("cnt").textContent = "Searching"
  $("why").textContent = ""
  $("grid").replaceChildren()
  $("msg").replaceChildren()
  $("more").hidden = true
  try {
    const r = await fetch(`/api/secondhand?${query}`)
    if (!r.ok) throw new Error(r.status)
    const found = await r.json()
    if (mine === turn) show(found)
  } catch (e) {
    if (mine !== turn) return
    items = []
    draw()
    $("msg").replaceChildren(el("div", { className: "box", textContent: "The search didn't work. Check that the preview is still running, then try again." }))
  }
}
$("find").onsubmit = (e) => {
  e.preventDefault()
  load(new URLSearchParams({ q: $("q").value }))
}
load("q=")
