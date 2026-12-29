// The values map, quiz, filters, product list and product page.
import { PAGE } from "./page.js"
import { ICON, STAGE_ICON } from "./icons.js"
import {
  STAGES,
  AREAS,
  LEVEL,
  EV,
  CLAIM,
  VAGUE,
  LABELS,
  SEASON,
  COLORS,
  CERT_WHY,
  CERTS,
  UNCLEAR,
  GOALS,
  GOAL,
  VALUES,
  VALUE,
  MOST,
  FABRICS,
  NATURAL,
  RULE_GROUPS,
  FACETS,
  FACET,
  MENU,
  SHOPS,
  IN_ORDER,
  SIZE_ORDER,
} from "./rules.js"

// One element holds the whole shop. It is kept when a shopper opens another page of the site, so the list loads once.
export const root = document.createElement("div")
root.className = "shopapp"
root.innerHTML = PAGE
const $ = (s) => root.querySelector(s),
  byElement = (id) => $("#" + CSS.escape(id)),
  esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";")
const cell = (s, a) => s + "-" + a,
  uniq = (a) => [...new Set(a)]
const FILL = ["var(--n)", "var(--r)", "var(--y)", "var(--g)"]
const mark = (l) =>
  `<svg class="mk" viewBox="0 0 24 24" role="img" aria-label="${LEVEL[l][0]}">${
    [
      '<circle cx="12" cy="12" r="10" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="3 3"/>',
      '<circle cx="12" cy="12" r="10" fill="none" stroke="var(--r)" stroke-width="3"/>',
      '<circle cx="12" cy="12" r="10" fill="none" stroke="var(--y)" stroke-width="3"/><path d="M12 2a10 10 0 0 0 0 20z" fill="var(--y)"/>',
      '<circle cx="12" cy="12" r="11" fill="var(--g)"/><path d="M6.8 12.4l3.5 3.5 7-7.4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    ][l]
  }</svg>`
// A mark that explains itself on hover, focus or tap.
const why = (l, g) =>
  `<button type="button" class="why" data-lv="${l}"${g ? ` data-goal="${g}"` : ""} aria-label="${LEVEL[l][0]}. What does this mean?" aria-expanded="false">${mark(l)}</button>`
// Everything shows until the shopper picks a value.
const DEF = () => ({
  vals: [], // most important first
  cells: [], // map pieces picked by hand
  proof: 1,
  on: false,
  all: false,
  fav: false,
  goals: [],
  labels: [],
  colors: [],
  season: [],
  only: [],
  out: [], // materials to leave out
  lv: 0,
  co: false,
  cat: [],
  cur: "USD",
  min: "",
  max: "",
  rate: "",
  made: [],
  avoid: "",
  brand: [],
  q: "",
  type: [],
  prof: true,
  facets: {},
  dims: {},
  shops: [],
  fresh: false,
  sort: "match",
  step: 0,
})
let allCats = []
let S = DEF(),
  P = [],
  LV = Object.fromEntries(Object.keys(GOAL).map((g) => [g, []])), // the kinds of proof found for each goal
  shown = 24,
  list = []
// Saved choices from the first version used certificate names.
const fix = (s) => ({
  ...DEF(),
  ...s,
  vals: (s.vals || []).filter((k) => VALUE[k]).slice(0, MOST),
  goals: (s.goals || []).filter((k) => GOAL[k]),
  labels: (s.labels || []).filter((k) => CERTS.includes(k)),
  colors: (s.colors || []).filter((k) => COLORS[k]),
  facets: Object.fromEntries(Object.entries(s.facets || {}).filter(([k, v]) => FACET[k] && v.length)),
  shops: (s.shops || []).filter((k) => SHOPS[k]),
})
const KEY = "momm-values-v2"
try {
  const o = JSON.parse(localStorage.getItem(KEY))
  if (o) S = fix({ ...S, ...o })
} catch (e) {}
// Map pieces filled in by the ranked values, each with the best rank behind it. Worked out once per change.
let filled = {},
  mapAreas = 0
const asks = () => S.vals.length + mapAreas
function pick() {
  filled = {}
  S.vals.forEach((k, i) => VALUE[k].cells.forEach((c) => (filled[c] ??= i)))
  mapAreas = uniq(S.cells.map((c) => c.split("-")[1])).length
  words = S.q.toLowerCase().split(/\s+/).filter(Boolean)
}
let words = []

// ---- colour matching (distance in Lab)
const lab = (h) => {
  let c = [1, 3, 5]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92)),
    [r, g, b] = c,
    f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
    x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047),
    y = f(0.2126 * r + 0.7152 * g + 0.0722 * b),
    z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const SL = Object.fromEntries(Object.entries(SEASON).map(([k, v]) => [k, v.map(lab)]))
const suits = (h, s) => {
  const a = lab(h)
  return SL[s].some((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 11)
}

// Plain color name for a swatch: the nearest of a few examples of each color.
const CL = Object.entries(COLORS).flatMap(([n, v]) => v.map((h) => [n, lab(h)]))
const colorName = (h) => {
  const a = lab(h)
  let best,
    d = 1e9
  for (const [n, b] of CL) {
    const x = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    if (x < d) {
      d = x
      best = n
    }
  }
  return best
}

// ---- evidence for one product: [{t,lv,cells,x,scope}]
function evidence(p) {
  const o = p.e.filter((k) => EV[k]).map((k) => ({ k, ...EV[k] }))
  for (const c of p.s)
    if (CLAIM[c])
      o.push({
        k: c,
        t: Object.values(GOAL).find((g) => g.of.includes(c))?.n || c,
        lv: 1,
        cells: CLAIM[c],
        x: `The brand or seller says “${c}”`,
      })
  return o
}
// Which filters each piece of evidence counts towards.
const USES = {}
for (const g of Object.values(GOAL)) for (const k of g.of) (USES[k] ||= []).push(g.k)
function prep(p) {
  p.e ||= []
  p.f ||= {}
  p.sh ||= []
  p.s ||= []
  if (p.h && !p.e.includes("hand")) p.e.push("hand")
  p.ev = evidence(p)
  p.g2 = {}
  for (const e of p.ev) for (const c of e.cells) p.g2[c] = Math.max(p.g2[c] || 0, e.lv)
  p.low = [p.n, p.b, p.by, p.c, p.w, p.s, p.i].flat().join(" ").toLowerCase()
  p.top = Math.max(0, ...p.ev.filter((e) => !e.scope).map((e) => e.lv))
  p.topc = Math.max(0, ...p.ev.map((e) => e.lv))
  p.kh = [...(p.k || []).map((k) => k[1]), ...(p.kx || [])] // every color it comes in
  p.cn = uniq([...(p.cf || []), ...(p.cf ? [] : p.kh).map(colorName)])
  p.gl = {}
  for (const e of p.ev) for (const g of USES[e.k] || []) p.gl[g] = Math.max(p.gl[g] || 0, e.lv)
  // Each value: how well it is backed up, or -1 when the listing says otherwise. Missing means not known.
  p.v = {}
  for (const v of Object.values(VALUE)) {
    const l = Math.max(0, ...(v.of || []).map((g) => p.gl[g] || 0)) || own(p, v.k)
    if (!l) continue
    p.v[v.k] = l
    if (l > 0) for (const c of v.cells) p.g2[c] = Math.max(p.g2[c] || 0, l)
  }
  return p
}
function own(p, k) {
  if (k === "usa") return p.w ? (p.w === "United States" ? 1 : -1) : 0
  // Yes needs percentages that cover all of it. Naming another material is enough for a no.
  if (k === "cotton") return p.o?.some((m) => m !== "cotton") || p.sy ? -1 : p.ox ? 1 : 0
  if (k === "natural") return p.sy ? -1 : p.ox && p.o.every((m) => NATURAL.includes(m)) ? 1 : 0
  return 0
}
const has = (p, k) => (p.v[k] || 0) >= S.proof

// ---- filters
function hit(p) {
  const a = new Set()
  for (const c of S.cells) if (p.g2[c] >= S.proof) a.add(c.split("-")[1])
  return a
}
// A product can be more than one kind, such as collagen with a vitamin.
const kinds = (p) => [p.t ?? []].flat()
function test(p, skip) {
  if (!words.every((w) => p.low.includes(w))) return 0
  if (S.fav && !favs.has(p.id)) return 0
  if (S.cat.length && !S.cat.includes(p.c)) return 0
  if (S.brand.length && !S.brand.includes(p.b)) return 0
  if (skip !== "made" && S.made.length && !S.made.includes(p.w)) return 0
  if (skip !== "type" && S.type.length && !kinds(p).some((t) => S.type.includes(t))) return 0
  if (skip !== "rules" && S.prof && !S.fav && breaks(p)) return 0
  for (const k in S.facets) {
    if (skip === "facet:" + k) continue
    // With several categories picked, shoe sizes only narrow the shoes.
    if (FACET[k].cats && !FACET[k].cats.includes(p.c)) continue
    // "facet" keeps products that don't state the detail, to count them.
    if (!p.f[k] ? skip !== "facet" : !p.f[k].some((v) => S.facets[k].includes(v))) return 0
  }
  for (const k in S.dims) {
    const [min, max] = S.dims[k]
    if (p.f[k] == null ? skip !== "facet" : (min !== "" && p.f[k] < +min) || (max !== "" && p.f[k] > +max)) return 0
  }
  if (skip !== "shops" && S.shops.length && !S.shops.some((k) => p.sh.includes(k))) return 0
  if (S.fresh && !isNew(p)) return 0
  if (S.min !== "" || S.max !== "") {
    if (p.p == null || p.u !== S.cur || (S.min !== "" && (p.pm ?? p.p) < +S.min) || (S.max !== "" && p.p > +S.max))
      return 0
  }
  if (S.rate) {
    const [a, n] = S.rate.split("/")
    if (!p.r || p.r[0] < +a || p.r[1] < +n) return 0
  }
  if (S.avoid) {
    if (!p.i) return skip === "avoid" ? 1 : 0
    const i = p.i.toLowerCase()
    if (
      S.avoid
        .toLowerCase()
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .some((t) => i.includes(t))
    )
      return 0
  }
  if (skip !== "goals") {
    if (S.goals.some((g) => (p.gl[g] || 0) < Math.max(1, S.lv))) return 0
    if (S.lv && !S.goals.length && (S.co ? p.topc : p.top) < S.lv) return 0
  }
  if (skip !== "labels" && S.labels.length && !S.labels.some((k) => p.e.includes(k))) return 0
  if (skip !== "colors" && S.colors.length && !p.cn.some((c) => S.colors.includes(c)))
    return skip === "color" && !p.k ? 1 : 0
  if (S.season.length && !p.kh.some((h) => S.season.some((s) => suits(h, s)))) return skip === "color" && !p.k ? 1 : 0
  if (S.only.length && skip !== "only" && (p.ox === 0 || !p.o?.every((m) => S.only.includes(m))))
    return skip === "material" && !p.o ? 1 : 0
  if (S.out.length && skip !== "out") {
    if (!p.o) return skip === "material" ? 1 : 0
    if (p.o.some((m) => S.out.includes(m))) return 0
    // Knowing only a shoe's sole or lining doesn't rule out leather.
    if (p.nu && S.out.includes("leather")) return skip === "material" ? 1 : 0
  }
  if (S.on && asks()) {
    const n = S.vals.filter((k) => has(p, k)).length + hit(p).size
    if (S.all ? n < asks() : !n) return 0
  }
  return 1
}
// A new brand launched or was founded in the last two years, by its own stated date.
const now = new Date()
const isNew = (p) => p.y != null && p.y > now.getFullYear() + now.getMonth() / 12 - 2
// A higher value always wins: meeting number 1 alone beats meeting 2 to 5 together. Hand-picked map pieces come last.
const rank = (p) => S.vals.reduce((n, k, i) => n + (has(p, k) ? 2 ** (MOST - i) : 0), hit(p).size ? 1 : 0)
const score = (p) => {
  let t = 0
  for (const k of S.vals) t += p.v[k] === -1 ? -6 : has(p, k) ? p.v[k] : 0
  for (const c of S.cells) if ((p.g2[c] || 0) >= S.proof) t += p.g2[c]
  // Products with a photo come first when nothing else sets them apart.
  return t + (p.r && p.r[1] > 19 ? p.r[0] / 2 : 0) + (p.im ? 3 : 0)
}
const money = (p) => {
  if (p.p == null) return "Price not listed"
  if (!p.u) return p.p.toFixed(2) + " (currency not stated)"
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: p.u }).format(p.p)
  } catch (e) {
    return p.p + " " + p.u
  }
}

// ---- drawings
const pt = (r, k) => {
    const a = ((k * 60 - 120) * Math.PI) / 180
    return [r * Math.cos(a), r * Math.sin(a)]
  },
  poly = (r0, r1, k) =>
    [pt(r0, k), pt(r1, k), pt(r1, k + 1), pt(r0, k + 1)].map((q) => q.map((n) => n.toFixed(1)).join()).join(" ")
function wheel(g, stages) {
  return `<svg class="w" viewBox="-51 -46 102 92" aria-hidden="true">${stages.length > 1 ? AREAS.map(([a], k) => stages.map((s, i) => `<polygon points="${poly(6 + i * 7.2, 6 + (i + 1) * 7.2, k)}" fill="${FILL[g[cell(s, a)] || 0]}" stroke="var(--card)" stroke-width="1"/>`).join("")).join("") : AREAS.map(([a], k) => `<polygon points="${poly(0, 49, k)}" fill="${FILL[g[cell(stages[0], a)] || 0]}" stroke="var(--wash)" stroke-width="2.5"/>`).join("")}</svg>`
}
const R0 = 26,
  RW = 30
function drawMap() {
  const n = {}
  for (const p of P) for (const c in p.g2) if (p.g2[c] >= S.proof) n[c] = (n[c] || 0) + 1
  // Striped pieces have no data behind them, so they don't read as a poor score.
  const stripes = (id, base) =>
    `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${base}"/><path d="M0 0V8" stroke="light-dark(#b9c5d2,#4d617c)" stroke-width="2.5"/></pattern>`
  let h = `<defs>${stripes("none", "light-dark(#f1f5f8,#1c2a3f)")}${stripes("none-on", "light-dark(#c9ece8,#17494a)")}</defs>`
  AREAS.forEach(([a, an], k) => {
    STAGES.forEach(([s, sn], i) => {
      const c = cell(s, a),
        on = c in filled || S.cells.includes(c),
        deep = c in filled ? 100 - filled[c] * 15 : 30,
        q = n[c] || 0
      h += `<polygon class="c" tabindex="0" role="button" aria-pressed="${on}" data-c="${c}" points="${poly(R0 + i * RW, R0 + (i + 1) * RW, k)}" fill="${complete() && !q ? `url(#none${on ? "-on" : ""})` : on ? `color-mix(in oklab,#12a594 ${deep}%,light-dark(#fff,#0f2f33))` : "light-dark(#fff,#26354c)"}" aria-label="${sn}, ${an}: ${q ? q + " products" : "no data yet"}"/>`
    })
    const m = [(pt(1, k)[0] + pt(1, k + 1)[0]) / 2, (pt(1, k)[1] + pt(1, k + 1)[1]) / 2],
      ix = m[0] * (k % 3 ? 276 : 262),
      iy = m[1] * (k % 3 ? 262 : 262)
    const name = ["Materials", "Water", "Energy", "Waste", "People", "Ownership"][k],
      on = STAGES.some(([s]) => cell(s, a) in filled || S.cells.includes(cell(s, a)))
    h += `<g class="ar${on ? " on" : ""}" data-a="${a}" transform="translate(${ix.toFixed(0)} ${iy.toFixed(0)})">${k % 3 ? `<svg x="-24" y="-40" width="48" height="48" viewBox="0 0 100 100">${ICON[a]}</svg><text text-anchor="middle" y="28">${name}</text>` : `<svg x="-68" y="-22" width="42" height="42" viewBox="0 0 100 100">${ICON[a]}</svg><text x="-18" y="6">${name}</text>`}</g>`
  })
  STAGES.forEach(([s, sn], i) => {
    if (i)
      h += `<text class="rl" text-anchor="middle" x="0" y="${(-(R0 + (i + 0.5) * RW) * 0.866 + 5).toFixed(0)}">${sn}</text>`
  })
  $("#map").innerHTML = h
  say()
}
function say(c) {
  const el = $("#say")
  if (!c) {
    el.innerHTML = `<b>${
      S.vals.length
        ? "Filled in from your answers"
        : S.cells.length
          ? "Your picks"
          : "Nothing picked yet, so everything shows"
    }</b><br>${S.vals.length > 1 ? "Darker pieces are higher on your list. " : ""}Striped pieces have no data yet.`
    return
  }
  const [s, a] = c.split("-"),
    n = P.filter((p) => (p.g2[c] || 0) >= S.proof).length
  el.innerHTML = `<b>${STAGES.find((x) => x[0] === s)[1]}, ${AREAS.find((x) => x[0] === a)[1].toLowerCase()}</b><br>${n ? `${n.toLocaleString()} products ${complete() ? "" : "so far "}have something here` : !complete() ? "None in the categories opened so far" : S.proof > 1 ? "No data with this much proof yet" : "No data yet"}${
    c in filled
      ? `<br>From your answers: ${S.vals
          .filter((k) => VALUE[k].cells.includes(c))
          .map((k) => esc(VALUE[k].n))
          .join(", ")}`
      : ""
  }`
}
// Pieces that come from the quiz stay until the answer changes, so taps only add or remove the others.
function toggleArea(a) {
  const mine = STAGES.map(([s]) => cell(s, a)).filter((c) => !(c in filled)),
    all = mine.every((c) => S.cells.includes(c))
  S.cells = S.cells.filter((c) => !mine.includes(c)).concat(all ? [] : mine)
  S.on = true
  draw()
}
function toggleCell(c) {
  if (c in filled) return
  tog("cells", c)
  S.on = true
  draw()
}

// ---- quiz
const pill = (on, d, h) => `<button type="button" aria-pressed="${on}" ${d}>${h}</button>`
const swatch = (l) =>
  l
    .map(
      (s) =>
        `<div class="sw" aria-hidden="true">${SEASON[s].map((h) => `<i style="background:${h}"></i>`).join("")}</div>`,
    )
    .join("")
// A list that adds one more each time, with what is picked so far under it.
const adder = (k, id, name, all, none) =>
  `<label class="f">${name}<select id="${id}" data-add="${k}">${opts(
    all.filter((x) => !S[k].includes(x)),
    "",
    S[k].length ? "Add another" : none,
  )}</select></label>${S[k].length ? `<div class="chips">${S[k].map((v) => `<button type="button" class="chip" data-x="${k}" data-v="${esc(v)}">${esc(v)} <span aria-label="remove">×</span></button>`).join("")}</div>` : ""}`
const opts = (a, v, none) =>
  `<option value="">${none}</option>` + a.map((x) => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("")
function drawQuiz() {
  const n = S.vals.length,
    known = (k) => P.filter((p) => has(p, k)).length,
    name = (k) => `<b>${esc(VALUE[k].n)}</b>`
  const steps = [
    () =>
      `<legend>What matters most to you?</legend><p class="mu">Tap up to five, most important first.${n === MOST ? " That’s five. Take one off to swap it." : ""} Something that only matters in one place, like gluten free food? <a href="/shopping-profile">Add it to your profile</a>.</p>${VALUES.map(
        ([t, v]) => {
          // A value no product can meet yet is left out.
          const show = v.filter(({ k }) => !complete() || S.vals.includes(k) || P.some((p) => p.v[k] > 0))
          return show.length
            ? `<h3>${t}</h3><div class="pills vs">${show
                .map(({ k, n: t }) => {
                  const i = S.vals.indexOf(k)
                  return pill(
                    i >= 0,
                    `data-val="${k}" id="v-${k}"${i < 0 && n === MOST ? " disabled" : ""}`,
                    (i >= 0 ? `<i>${i + 1}</i>` : "") + esc(t),
                  )
                })
                .join("")}</div>`
            : ""
        },
      ).join("")}`,
    () =>
      n
        ? `<legend>If you can’t have it all, what wins?</legend><p class="mu">Put the one you’d give up last at the top.</p><ol class="order">${S.vals
            .map(
              (k, i) =>
                `<li><i>${i + 1}</i><span>${esc(VALUE[k].n)}<span>${known(k).toLocaleString()} ${known(k) === 1 ? "product" : "products"} so far</span></span><button type="button" data-move="${k}" data-by="-1" aria-label="Move ${esc(VALUE[k].n)} up"${i ? "" : " disabled"}>↑</button><button type="button" data-move="${k}" data-by="1" aria-label="Move ${esc(VALUE[k].n)} down"${i < n - 1 ? "" : " disabled"}>↓</button></li>`,
            )
            .join(
              "",
            )}</ol>${n > 1 ? `<p class="so">So you’d buy something that meets ${name(S.vals[0])} even if it misses ${n > 2 ? "everything else on your list" : name(S.vals[1])}.</p>` : ""}`
        : `<legend>If you can’t have it all, what wins?</legend><p class="mu">Go back and pick at least two things to put in order.</p>`,
    () =>
      `<legend>Is the brand’s word good enough?</legend><p class="mu">Asking for more proof shows fewer products.</p><div class="pills col">${[
        [1, "Yes, I’ll trust the brand"],
        [2, "Someone else should have checked"],
        [3, "Only outside inspectors or labs"],
      ]
        .map(([l, t]) => pill(S.proof === l, `data-l="${l}"`, mark(l) + `<span>${t}</span>`))
        .join("")}</div>`,
    () =>
      `<legend>Any colors you love?</legend><p class="mu">Skip this if you don’t mind.</p><div class="cols">${Object.keys(
        COLORS,
      )
        .map(
          (c) =>
            `<button type="button" data-col="${c}" aria-pressed="${S.colors.includes(c)}"><i style="background:${COLORS[c][0]}"></i>${c}</button>`,
        )
        .join(
          "",
        )}</div>${adder("season", "qs", "Or my color season", Object.keys(SEASON), "Any season")}${swatch(S.season)}`,
  ]
  const last = steps.length - 1
  S.step = Math.min(S.step, last)
  $("#quiz").innerHTML =
    `<div class="dots">${steps.map((_, i) => `<button type="button" class="${i <= S.step ? "on" : ""}" data-step="${i}" aria-label="Question ${i + 1}"><i></i></button>`).join("")}</div><fieldset>${steps[S.step]()}</fieldset><div class="nav">${S.step ? '<button type="button" class="sec" data-step="' + (S.step - 1) + '">Back</button>' : '<button type="button" class="sec" data-reset>Start over</button>'}${S.step < last ? `<button type="button" class="pri" data-step="${S.step + 1}">Next</button>` : `<button type="button" class="pri" data-go>See ${list.length.toLocaleString()} products</button>`}</div>`
}

// ---- category menu under the header
const MORE = "More"
const menu = () => {
  // Until the list has loaded, the menu shows every category.
  const there = MENU.map(([n, c]) => [n, c.filter((x) => !allCats.length || allCats.includes(x))]).filter(
      ([, c]) => c.length,
    ),
    rest = allCats.filter((c) => !MENU.some(([, l]) => l.includes(c)))
  return rest.length ? [...there, [MORE, rest]] : there
}
function drawMenu() {
  const x = $("#cats").scrollLeft
  $("#cats").innerHTML =
    `<button type="button" data-cats=""${S.cat.length ? "" : ' class="on"'}>All</button>` +
    menu()
      .map(([n, c]) => {
        const on = c.some((k) => S.cat.includes(k)) ? ' class="on"' : ""
        return c.length > 1
          ? `<button type="button"${on} data-menu="${esc(n)}" aria-expanded="false" aria-controls="catm">${esc(n)} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`
          : `<button type="button"${on} data-cats="${esc(c[0])}">${esc(n)}</button>`
      })
      .join("")
  $("#cats").scrollLeft = x
}
let menuT
const menuBtn = () => $('#cats [aria-expanded="true"]')
function closeMenu() {
  clearTimeout(menuT)
  menuBtn()?.setAttribute("aria-expanded", "false")
  $("#catm").hidden = true
}
function openMenu(b) {
  clearTimeout(menuT)
  if (menuBtn() === b) return
  closeMenu()
  b.setAttribute("aria-expanded", "true")
  const name = b.dataset.menu,
    c = menu().find(([n]) => n === name)[1],
    m = $("#catm"),
    row = (v, t) =>
      `<button type="button" data-cats="${esc(v.join("|"))}"${v.join() === S.cat.join() ? ' aria-current="true"' : ""}>${esc(t)}</button>`
  m.innerHTML = (name === MORE ? "" : row(c, "All " + name)) + c.map((x) => row([x], x)).join("")
  m.hidden = false
  placeMenu()
}
function placeMenu() {
  const r = menuBtn()?.getBoundingClientRect(),
    m = $("#catm")
  if (!r) return
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px"
  m.style.top = r.bottom + "px"
}
$("#cats").addEventListener("click", (e) => {
  const b = e.target.closest("[data-menu]")
  // A mouse has already opened it by pointing, so only a tap or the keyboard closes it here.
  if (b) menuBtn() === b && e.pointerType !== "mouse" ? closeMenu() : openMenu(b)
})
for (const el of [$("#cats"), $("#catm")]) {
  el.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return
    clearTimeout(menuT)
    const b = e.target.closest("[data-menu]")
    if (b) openMenu(b)
    else if (e.target.closest("#cats button")) closeMenu()
  })
  el.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") menuT = setTimeout(closeMenu, 200)
  })
}
$("#cats").addEventListener("scroll", placeMenu)
addEventListener("scroll", placeMenu, { passive: true })
addEventListener("resize", closeMenu)
root.addEventListener("keydown", (e) => {
  const b = menuBtn()
  if (e.key === "Escape" && b) {
    closeMenu()
    b.focus()
  }
})
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cats]")
  if (b) {
    closeMenu()
    S.cat = b.dataset.cats ? b.dataset.cats.split("|") : []
    fitCategory()
    draw()
    shopY = 0
    if (view === "shop" || view === "favorites") $("#shop").scrollIntoView()
    else go("/products?shop")
  } else if (!e.target.closest("#cats,#catm")) closeMenu()
})

// Where a size comes in the list: letters, babies' sizes, children's, then numbers.
function sizeAt(v) {
  const n = parseFloat(/[\d.]+/.exec(v)?.[0] ?? 0) * (/quarts$/.test(v) ? 32 : 1),
    letter = SIZE_ORDER.indexOf({ Small: "S", Medium: "M", Large: "L" }[v] || v)
  if (letter >= 0) return letter - 100
  if (/^(Women’s|Men’s|EU|UK) /.test(v)) return { W: 3000, M: 4000, U: 5000, E: 6000 }[v[0]] + n
  if (v === "Newborn" || v === "From birth") return -1
  if (/month/.test(v)) return n
  if (/^\d+T$|year|and up$/.test(v) && !/SPF/.test(v)) return 24 + n * 12
  return 2000 + n + (/^(Over|Large)/.test(v) ? 0.5 : 0)
}

// ---- sidebar
let openS = new Set([
  "Materials",
  "Ingredients to avoid",
  "Size",
  "Skin type",
  "Hair type",
  "Scent",
  "Comes as",
  "Bed size",
  "Animal",
  "Features",
])
function count(f) {
  return P.reduce((n, p) => n + (f(p) ? 1 : 0), 0)
}
const US = "United States"
function drawSide() {
  // Everything below looks at the chosen category only, so filters with nothing behind them there stay hidden.
  const inCat = S.cat.length ? P.filter((p) => S.cat.includes(p.c)) : P
  const some = (f) => inCat.some(f)
  // How many of these products have each value, counted in one pass.
  const tally = (products, of) => {
    const n = new Map()
    for (const p of products) for (const v of new Set(of(p))) n.set(v, (n.get(v) || 0) + 1)
    return n
  }
  const left = (skip) => P.filter((p) => test(p, skip))
  const colorN = tally(left("colors"), (p) => p.cn),
    labelN = tally(left("labels"), (p) => p.e),
    shopN = tally(left("shops"), (p) => p.sh),
    madeN = tally(left("made"), (p) => [p.w]),
    goalsHere = tally(inCat, (p) => Object.keys(p.gl).filter((k) => p.gl[k])),
    labelsHere = tally(inCat, (p) => p.e),
    shopsHere = tally(inCat, (p) => p.sh),
    base = left("goals"),
    least = Math.max(1, S.lv),
    goalN = {},
    grp = (n, b) =>
      `<details data-g="${n}"${openS.has(n) ? " open" : ""}><summary>${n}</summary><div>${b}</div></details>`
  // How many products each goal would leave, counted in one pass.
  for (const p of base) {
    const missing = S.goals.filter((g) => (p.gl[g] || 0) < least)
    if (missing.length > 1) continue
    for (const k in p.gl) if (p.gl[k] >= least && (!missing.length || missing[0] === k)) goalN[k] = (goalN[k] || 0) + 1
  }
  // One row per goal, with a mark for each kind of proof we have for it.
  const goal = (g) => {
    const on = S.goals.includes(g.k)
    if (!on && !goalsHere.has(g.k)) return ""
    const n = goalN[g.k] || 0
    return `<div class="ck${n ? "" : " z"}"><label><input type="checkbox" data-goal-on="${g.k}" id="g-${g.k}"${on ? " checked" : ""}><span>${esc(g.a || g.n)}</span></label>${LV[g.k].map((l) => why(l, g.k)).join("")}<em>${n.toLocaleString()}</em></div>`
  }
  const top = (f, n) => {
    const c = {}
    for (const p of inCat) {
      const v = f(p)
      if (v) c[v] = (c[v] || 0) + 1
    }
    return Object.keys(c)
      .sort((a, b) => c[b] - c[a])
      .slice(0, n)
  }
  const topMany = (f, n) => {
    const c = {}
    for (const p of inCat) for (const v of f(p) || []) c[v] = (c[v] || 0) + 1
    return Object.keys(c)
      .sort((a, b) => c[b] - c[a])
      .slice(0, n)
  }
  const box = (attr, id, on, name, n) =>
    `<label class="ck${n ? "" : " z"}"><input type="checkbox" ${attr} id="${esc(id)}"${on ? " checked" : ""}><span>${esc(name)}</span><em>${n.toLocaleString()}</em></label>`
  const when = (ok, make) => (ok ? make() : "")
  const facet = ({ k, n: name, cats }) => {
    const on = S.facets[k] || []
    if (cats && !cats.some((c) => S.cat.includes(c)) && !on.length) return ""
    const ordered = IN_ORDER.includes(k)
    const all = new Map()
    for (const p of inCat) for (const v of p.f[k] || []) all.set(v, (all.get(v) || 0) + 1)
    if (
      !on.length &&
      ([...all.values()].filter((n) => ordered || n > 2).length < 2 || [...all.values()].reduce((a, b) => a + b, 0) < 5)
    )
      return ""
    if (k === "phone_model")
      // More than a hundred, so these are a list to pick from.
      return grp(
        name,
        `<label class="f">Pick your phone<select id="phone" data-addfacet="${k}">${opts(
          [...all.keys()].filter((v) => !on.includes(v)).sort((a, b) => b.localeCompare(a, "en", { numeric: true })),
          "",
          on.length ? "Add another" : "Any phone",
        )}</select></label>${on.map((v) => `<button type="button" class="chip" data-x="facet:${k}" data-v="${esc(v)}">${esc(v)} <span aria-label="remove">×</span></button>`).join("")}`,
      )
    const n = tally(
      P.filter((p) => p.f[k] && test(p, "facet:" + k)),
      (p) => p.f[k],
    )
    const values = [...all]
      // Women’s, men’s and unisex sizes make a long list, so only those that fit the other filters show.
      .filter(([v, all]) => on.includes(v) || (k === "shoe_size" ? n.get(v) : all > 2 || ordered))
      .sort((a, b) => b[1] - a[1])
      .slice(0, k === "shoe_size" ? 80 : ordered || k === "garment_type" || k === "health_goal" ? 40 : 16)
      .sort((a, b) => (ordered ? sizeAt(a[0]) - sizeAt(b[0]) : 0))
    return grp(
      name,
      values
        .map(([v]) => box(`data-facet="${k}" value="${esc(v)}"`, `f-${k}-${v}`, on.includes(v), v, n.get(v) || 0))
        .join(""),
    )
  }
  const dims = ["width", "depth", "height"].filter((k) => S.cat.length && some((p) => p.f[k]))
  const forCategory = !S.cat.length
    ? '<p class="mu sm hint">Pick a category in the menu at the top to see its own filters, such as sizes, scents or skin type.</p>'
    : FACETS.map(facet).join("") +
      (dims.length
        ? grp(
            "Measurements in inches",
            dims
              .map((k) => {
                const [min, max] = S.dims[k] || ["", ""]
                return `<div class="dim"><span>${k[0].toUpperCase() + k.slice(1)}</span>${["Min", "Max"].map((t, i) => `<input type="number" min="0" id="d-${k}-${i}" data-dim="${k}" placeholder="${t}" aria-label="${t === "Min" ? "Smallest" : "Largest"} ${k}" value="${esc([min, max][i])}">`).join("")}</div>`
              })
              .join(""),
          )
        : "")
  const types = S.cat.length ? topMany(kinds, 40) : []
  // A checkbox per value of one plain field ("of" gives a product's list of them), most common first.
  const checks = (k, values, of, found = tally(left(k), of)) => {
    return values
      .map((v) => [v, found.get(v) || 0])
      .filter(([v, n]) => n || S[k].includes(v))
      .map(([v, n]) =>
        box(`data-in="${k}" value="${esc(v)}"`, `${k}-${v}`, S[k].includes(v), v[0].toUpperCase() + v.slice(1), n),
      )
      .join("")
  }
  // Fabrics sit above the other material filters. Anything not in the avoid checklist can be typed under it.
  const before = (n) => {
    if (n === "Materials" && (S.only.length || some((p) => p.o)))
      return checks("only", uniq([...FABRICS, ...S.only, ...topMany((p) => p.o, 14)]), (p) =>
        p.ox === 0 ? [] : p.o?.filter((v) => p.o.every((m) => m === v || S.only.includes(m))),
      )
    return ""
  }
  const leaveOut = () =>
    when(S.out.length || some((p) => p.o), () =>
      grp(
        "Materials to leave out",
        checks("out", uniq([...S.out, ...topMany((p) => p.o, 14)]), (p) => p.o || []) +
          '<p class="mu sm hint">Hides listings that name it, and listings that name no material at all. The number is how many name it.</p>',
      ),
    )
  const after = (n) =>
    n === "Ingredients to avoid" && (S.avoid || some((p) => p.i))
      ? `<label class="f">Something else<input type="text" id="avoid" value="${esc(S.avoid)}" placeholder="coconut, limonene"></label>`
      : n === "Materials" && some((p) => p.o)
        ? '<p class="mu sm hint">Pick as many as you like. You’ll see products where every material the listing names is one you picked. Clothes and other cloth also need percentages that add up to 100, or words like “100% cotton”.</p>'
        : n === "People and animals" && some((p) => p.gl.vegetarian)
          ? '<p class="mu sm hint">Vegan and vegetarian go by the brand’s or seller’s word. Most of these listings don’t give ingredients we can check.</p>'
          : ""
  $("#side").innerHTML =
    `<div class="my"><label class="ck"><input type="checkbox" id="on"${S.on ? " checked" : ""}><b>Filter by my values</b></label><label class="ck"><input type="checkbox" id="all"${S.all ? " checked" : ""}>Must match every value</label>${view === "favorites" ? "" : `<label class="ck"><input type="checkbox" id="fav"${S.fav ? " checked" : ""}>Only my favorites</label>`}${RULES.length ? `<label class="ck"><input type="checkbox" id="prof"${S.prof ? " checked" : ""}>Use my profile rules</label>` : ""}<a class="sm" href="/shopping-profile">${RULES.length ? "Change my profile" : "Rules for one category, like gluten free only in food"}</a></div>
 <label class="f">Search<input type="text" id="q" value="${esc(S.q)}" placeholder="toothbrush, towel, brand"></label>` +
    when(S.made.includes(US) || some((p) => p.w === US), () =>
      box(`data-in="made" value="${US}"`, "usa", S.made.includes(US), "Made in the US", madeN.get(US) || 0),
    ) +
    (types.length > 1 ? grp("Kind of product", checks("type", types, kinds)) : "") +
    forCategory +
    (P.some((p) => p.y)
      ? `<label class="ck"><input type="checkbox" id="fresh"${S.fresh ? " checked" : ""}>Only brands launched in the last two years</label>`
      : "") +
    `<div class="pf"><div class="ck"><label><input type="checkbox" id="aud"${S.lv === 3 ? " checked" : ""}><b>Audited only</b></label>${why(3)}</div>${S.lv ? `<label class="ck"><input type="checkbox" id="co"${S.co ? " checked" : ""}>Count the company’s certificates too</label>` : ""}</div>` +
    GOALS.map(([n, g]) => [n, before(n) + g.map(goal).join("") + after(n)])
      .map(([n, rows]) => rows && grp(n, rows) + (n === "Materials" ? leaveOut() : ""))
      .join("") +
    '<a class="sm" href="/labels">What the marks mean</a>' +
    grp(
      "Where to buy",
      Object.keys(SHOPS)
        .filter((k) => S.shops.includes(k) || shopsHere.has(k))
        .map((k) => box(`data-shop="${k}"`, "w-" + k, S.shops.includes(k), SHOPS[k], shopN.get(k) || 0))
        .join("") || '<p class="mu sm">We don’t have store links here yet.</p>',
    ) +
    when(S.min !== "" || S.max !== "" || some((p) => p.p != null), () =>
      grp(
        "Price",
        `<div style="display:grid;grid-template-columns:1fr 1fr 1.1fr;gap:8px"><input type="number" id="min" min="0" placeholder="Min" aria-label="Lowest price" value="${esc(S.min)}"><input type="number" id="max" min="0" placeholder="Max" aria-label="Highest price" value="${esc(S.max)}"><select id="cur" aria-label="Currency">${top(
          (p) => p.u,
          9,
        )
          .map((c) => `<option${c === S.cur ? " selected" : ""}>${c}</option>`)
          .join("")}</select></div>`,
      ),
    ) +
    when(S.rate || some((p) => p.r), () =>
      grp(
        "Reviews",
        [
          ["", "Any"],
          ["4/1", "4 stars and up"],
          ["4.5/20", "Well reviewed: 4.5 and up, 20+ reviews"],
        ]
          .map(
            ([v, t]) =>
              `<label class="ck"><input type="radio" name="rate" id="r${v}" value="${v}"${S.rate === v ? " checked" : ""}>${t}</label>`,
          )
          .join(""),
      ),
    ) +
    when(S.colors.length || S.season.length || some((p) => p.k), () =>
      grp(
        "Color",
        `<div class="cols">${Object.keys(COLORS)
          .map((c) => {
            const n = colorN.get(c) || 0
            return `<button type="button" data-col="${c}" id="c-${c}" aria-pressed="${S.colors.includes(c)}"${n ? "" : ' class="z"'}><i style="background:${COLORS[c][0]}"></i>${c}<em>${n}</em></button>`
          })
          .join(
            "",
          )}</div>${adder("season", "season", "Or my color season", Object.keys(SEASON), "Any season")}${swatch(S.season)}`,
      ),
    ) +
    when(S.made.length || some((p) => p.w), () =>
      grp(
        "Made in",
        checks(
          "made",
          top((p) => p.w, 20),
          (p) => [p.w],
          madeN,
        ),
      ),
    ) +
    grp(
      "Brand",
      adder(
        "brand",
        "brand",
        "Pick as many as you like",
        top((p) => p.b, 1e4).sort(new Intl.Collator("en").compare),
        "All brands",
      ),
    ) +
    grp(
      "Certificates by name",
      CERTS.filter((k) => S.labels.includes(k) || labelsHere.has(k))
        .map((k) => {
          const n = labelN.get(k) || 0
          return `<div class="ck${n ? "" : " z"}"><label><input type="checkbox" data-label="${k}" id="l-${k}"${S.labels.includes(k) ? " checked" : ""}><span>${esc(EV[k].t)}</span></label>${why(EV[k].lv, "cert:" + k)}<em>${n.toLocaleString()}</em></div>`
        })
        .join(""),
    )
}

// ---- favorites, saved in this browser only
const FAV = "momm-favorites-v1"
// A list, so it can move into an account later: private, with one entry per product.
const FAVORITES = {
  id: "favorites",
  owner: null,
  title: "Favorites",
  visibility: "private",
  created_at: null,
  items: [],
}
try {
  const saved = JSON.parse(localStorage.getItem(FAV))
  if (Array.isArray(saved?.items)) Object.assign(FAVORITES, saved)
} catch (e) {}
const favs = new Set(FAVORITES.items.map((i) => i.product_id))
const heart = (p) =>
  // Every size of a product shares one heart.
  `<button type="button" class="fav" data-fav="${p.m || p.id}" aria-pressed="${favs.has(p.m || p.id)}" aria-label="Save ${esc(p.n)} to favorites"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2z"/></svg></button>`
function showFavs() {
  root.querySelectorAll("[data-fav]").forEach((b) => b.setAttribute("aria-pressed", favs.has(b.dataset.fav)))
}
function toggleFav(id) {
  const added_at = new Date().toISOString()
  FAVORITES.created_at ||= added_at
  if (favs.delete(id)) FAVORITES.items = FAVORITES.items.filter((i) => i.product_id !== id)
  else {
    favs.add(id)
    // The category says which part of the list to load for the favorites page.
    FAVORITES.items.push({ product_id: id, category: byId.get(id)?.c, added_at })
  }
  try {
    localStorage.setItem(FAV, JSON.stringify(FAVORITES))
  } catch (e) {}
  showFavs()
  if (S.fav && !product) draw()
}

// ---- profile rules, saved in this browser only: one filter that always applies in one category, or in all of them
const PROFILE = "momm-profile-v1"
let RULES = []
try {
  const saved = JSON.parse(localStorage.getItem(PROFILE))
  if (Array.isArray(saved?.rules)) RULES = saved.rules.filter((r) => GOAL[r.goal])
} catch (e) {}
const breaks = (p) => RULES.some((r) => (!r.category || r.category === p.c) && !p.gl[r.goal])
function setRules(next) {
  RULES = next
  S.prof = true
  try {
    localStorage.setItem(PROFILE, JSON.stringify({ rules: RULES }))
  } catch (e) {}
  drawProfile()
  draw()
}
function drawProfile() {
  const picked = [$("#rg").value, $("#rc").value],
    none = '<option value="">Choose</option>',
    of = (r) => P.filter((p) => !r.category || p.c === r.category)
  $("#rules").innerHTML = RULES.length
    ? `<ul class="order">${RULES.map((r, i) => {
        const all = of(r)
        return `<li><span>${esc(GOAL[r.goal].n)}, ${r.category ? "only in " + esc(r.category) : "in everything"}<span>${complete() ? `${all.filter((p) => p.gl[r.goal]).length.toLocaleString()} of ${all.length.toLocaleString()} products say so. The rest are hidden.` : "Products that don’t say so are hidden."}</span></span><button type="button" data-unrule="${i}" aria-label="Remove ${esc(GOAL[r.goal].n)}">×</button></li>`
      }).join("")}</ul>`
    : '<p class="mu">No rules yet.</p>'
  $("#rg").innerHTML =
    none +
    GOALS.filter(([n]) => RULE_GROUPS.includes(n))
      .map(
        ([n, g]) =>
          `<optgroup label="${n}">${g
            .filter((x) => !complete() || P.some((p) => p.gl[x.k]))
            .map((x) => `<option value="${x.k}">${esc(x.n)}</option>`)
            .join("")}</optgroup>`,
      )
      .join("")
  $("#rc").innerHTML =
    none + '<option value="*">Everything</option>' + allCats.map((c) => `<option>${esc(c)}</option>`).join("")
  $("#rg").value = picked[0]
  $("#rc").value = picked[1]
}
$("#ruleform").addEventListener("submit", (e) => {
  e.preventDefault()
  const goal = $("#rg").value,
    c = $("#rc").value
  if (!goal || !c) return
  const rule = { goal, category: c === "*" ? null : c }
  setRules([...RULES.filter((r) => r.goal !== rule.goal || r.category !== rule.category), rule])
})
$("#rules").addEventListener("click", (e) => {
  const b = e.target.closest("[data-unrule]")
  if (b) setRules(RULES.filter((_, i) => i !== +b.dataset.unrule))
})

// ---- photos
const okImg = (u) => /^https:\/\//.test(u || "") || /^\/catalog\/photo\/[\w-]+\.(jpe?g|png|webp)$/.test(u || "")
const small = (u, w) => {
  try {
    const x = new URL(u)
    if (x.hostname === "cdn.shopify.com") x.searchParams.set("width", w)
    return x.href
  } catch (e) {
    return u
  }
}
const NO_PHOTO = "<span>No photo yet</span>"
const photo = (u, w) =>
  `<div class="pic">${okImg(u) ? `<img src="${esc(small(u, w))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : NO_PHOTO}</div>`
root.addEventListener(
  "error",
  (e) => {
    if (e.target.tagName !== "IMG") return
    const box = e.target.parentNode
    if (box.closest(".thumbs")) box.remove()
    else box.innerHTML = NO_PHOTO
  },
  true,
)
// The hexagon as a small icon: the best proof we have for each of the six areas, over all stages.
const badge = (p) =>
  wheel(Object.fromEntries(AREAS.map(([a]) => ["x-" + a, Math.max(...STAGES.map(([s]) => p.g2[cell(s, a)] || 0))])), [
    "x",
  ])
const maker = (shop) => (shop ? `Maker not stated, sold by ${shop}` : "Maker not stated")
const card = (p) =>
  `<div class="p"><a href="/products/${p.id}">${photo(p.im, 500)}<small class="mu">${esc(p.b || maker(p.by))}</small><b>${esc(p.n)}</b>${S.vals.length ? ranks(p) : ""}${
    p.k
      ? `<span class="dotz" aria-label="Colors: ${esc(p.k.map((k) => k[0]).join(", "))}">${p.k
          .slice(0, 7)
          .map((k) => `<i style="background:${k[1]}"></i>`)
          .join("")}</span>`
      : ""
  }${p.zn ? `<small class="mu">${p.zn} sizes</small>` : ""}<span class="r"><span>${p.pm ? "From " : ""}${esc(money(p))}</span>${p.r ? `<span>★ ${p.r[0]} <span class="mu">(${p.r[1].toLocaleString()})</span></span>` : ""}</span></a>${heart(p)}<button type="button" class="hex" data-quick="${p.id}" aria-label="Quick info: ${esc(p.n)}" title="Quick info">${badge(p)}</button></div>`

// Which of the shopper's values a product meets, by number. Filled means yes.
const ranks = (p) => {
  const yes = S.vals.filter((k) => has(p, k))
  return `<span class="rk" role="img" aria-label="${yes.length ? "Matches: " + esc(yes.map((k) => VALUE[k].n).join(", ")) : "Matches none of your values that we know of"}">${S.vals.map((k, i) => `<i class="${yes.includes(k) ? "y" : ""}">${i + 1}</i>`).join("")}</span>`
}
const mine = (p) =>
  S.vals.length
    ? `<h3>Your values</h3><ol class="mine">${S.vals
        .map((k, i) => {
          const l = p.v[k] || 0
          return `<li><i class="${l > 0 && l >= S.proof ? "y" : ""}">${i + 1}</i><span>${esc(VALUE[k].n)}<span>${l < 0 ? "No, says the listing" : l ? "Yes. " + LEVEL[l][0] : "Not known yet"}</span></span></li>`
        })
        .join("")}</ol>`
    : ""

// ---- results
function drawList() {
  const f = S.sort
  list = P.filter((p) => test(p))
  const sc = new Map(
    list.map((p) => [
      p,
      f === "rate"
        ? p.r
          ? (p.r[0] * p.r[1]) / (p.r[1] + 15) + (4.3 * 15) / (p.r[1] + 15)
          : 0
        : f === "match"
          ? score(p)
          : 0,
    ]),
  )
  list.sort(
    f === "lo"
      ? (a, b) => (a.p ?? 1e9) - (b.p ?? 1e9)
      : f === "hi"
        ? (a, b) => (b.p ?? -1) - (a.p ?? -1)
        : (a, b) => sc.get(b) - sc.get(a),
  )
  // Ranking decides first. Within the same rank, keep one brand from filling the first page.
  if (f === "match") {
    const seen = {}
    list = list
      .map((p) => [p, sc.get(p) - (seen[p.b] = (seen[p.b] || 0) + 1) * 1.1, rank(p)])
      .sort((a, b) => b[2] - a[2] || b[1] - a[1])
      .map((x) => x[0])
  }
  const what = view === "favorites" ? "favorite" : "product"
  // While files load, a list that no filter narrows already shows its full number, so the count doesn't jump.
  const chosen = S.cat.length ? S.cat : allCats
  const whole =
    busy && view !== "favorites" && list.length && list.length === P.filter((p) => chosen.includes(p.c)).length
  const total = whole ? chosen.reduce((n, c) => n + (files.get(c)?.products || 0), 0) : list.length
  $("#cnt").textContent =
    busy && !total
      ? "Loading products"
      : `${total.toLocaleString()} ${what}${total === 1 ? "" : "s"}${busy && !whole ? " so far" : ""}`
  $("#grid").innerHTML =
    list.slice(0, shown).map(card).join("") ||
    (busy ? " " : "") ||
    `<p>${S.fav && !favs.size ? "No favorites yet. Tap the heart on a product to save it here." : "Nothing matches all of that. Take off a filter above, or accept a lower level of proof."}</p>`
  $("#more").hidden = list.length <= shown
  const u = []
  if (unknown && !S.cat.length) u.push(`We don’t have a category called “${esc(unknown)}”, so this shows everything.`)
  for (const [k, t] of [
    ["season", "color"],
    ["colors", "color"],
    ["only", "material"],
    ["out", "material"],
    ["avoid", "ingredient list"],
  ])
    if (S[k].length && !(k === "colors" && S.season.length) && !(k === "out" && S.only.length)) {
      const n = count((p) => test(p, t === "ingredient list" ? k : t)) - list.length
      if (n > 0)
        u.push(
          `${n.toLocaleString()} more fit your other filters but don’t ${k === "out" ? "say enough about their materials" : `list ${t === "ingredient list" ? "an " + t : "a " + t} we can read`}.`,
        )
    }
  if (Object.keys(S.facets).length + Object.keys(S.dims).length) {
    const n = count((p) => test(p, "facet")) - list.length
    if (n > 0)
      u.push(
        `${n.toLocaleString()} more fit your other filters but don’t state ${[...Object.keys(S.facets).map((k) => FACET[k].n.toLowerCase()), ...Object.keys(S.dims)].join(" or ")}.`,
      )
  }
  if (S.on && asks()) {
    S.on = false
    const n = count((p) => !p.ev.length && !Object.keys(p.v).length && test(p))
    S.on = true
    if (n)
      u.push(
        `${n.toLocaleString()} more fit your other filters, but we don’t know enough about them yet to match your values. <button type="button" data-off>Show them too</button>`,
      )
  }
  if (RULES.length && S.prof && !S.fav) {
    const n = count((p) => test(p, "rules")) - list.length
    if (n > 0)
      u.push(
        `Your profile rules hide ${n.toLocaleString()} that don’t say they fit. <a href="/shopping-profile">Change my rules</a>`,
      )
  }
  $("#unk").innerHTML = u.length ? `<p class="unk">${u.join("<br>")}</p>` : ""
  const c = []
  const add = (t, k, v) =>
    c.push(
      `<button type="button" class="chip" data-x="${k}" data-v="${esc(v ?? "")}">${esc(t)} <span aria-label="remove">×</span></button>`,
    )
  if (S.fav && view !== "favorites") add("My favorites", "fav")
  if (S.on) {
    S.vals.forEach((k, i) => add(i + 1 + ". " + VALUE[k].n, "vals", k))
    if (S.cells.length) add(S.cells.length + (S.cells.length === 1 ? " map piece" : " map pieces"), "cells")
  }
  S.goals.forEach((g) => add(GOAL[g].n, "goals", g))
  S.labels.forEach((k) => add(EV[k].t, "labels", k))
  S.colors.forEach((k) => add(k, "colors", k))
  if (S.lv) add(S.co ? "Product or company audited" : "Product audited", "lv")
  for (const k of ["season", "cat", "type", "brand"]) S[k].forEach((v) => add(v, k, v))
  S.only.forEach((v) => add("Made of " + v, "only", v))
  S.out.forEach((v) => add("No " + v, "out", v))
  S.made.forEach((v) => add("Made in " + (v === US ? "the US" : v), "made", v))
  for (const k in S.facets) S.facets[k].forEach((v) => add(FACET[k].n + ": " + v, "facet:" + k, v))
  for (const k in S.dims)
    add(`${k[0].toUpperCase() + k.slice(1)} ${S.dims[k][0] || 0} to ${S.dims[k][1] || "any"} in`, "dim:" + k)
  S.shops.forEach((k) => add(SHOPS[k], "shops", k))
  if (S.fresh) add("New brands", "fresh")
  if (S.rate) add(S.rate === "4/1" ? "4 stars and up" : "Well reviewed", "rate")
  if (S.avoid) add("No " + S.avoid, "avoid")
  if (S.min !== "") add("From " + S.min + " " + S.cur, "min")
  if (S.max !== "") add("Up to " + S.max + " " + S.cur, "max")
  if (S.on && S.proof > 1) add("Proof: " + LEVEL[S.proof][0].toLowerCase(), "proof")
  $("#chips").innerHTML =
    c.join("") +
    (c.length
      ? '<button type="button" class="chip" data-reset style="background:none;text-decoration:underline">Clear all</button>'
      : "")
}

// ---- product timeline, on the quick view and the product page
const line = (e) =>
  `<li class="ev">${mark(e.lv)}<span>${esc(e.d || e.t)}${e.x || e.d ? `<span>${esc([e.d && e.t.replace(/ \(company\)$/, ""), e.x].filter(Boolean).join(". "))}</span>` : ""}</span></li>`
function timeline(p) {
  const facts = {
    src: p.g && "Sourced from " + p.g,
    mfg: [p.w && "Made in " + p.w, p.h && p.h[0].toUpperCase() + p.h.slice(1)].filter(Boolean).join(". "),
    pkg: p.pk && "Comes in " + p.pk,
  }
  const stop = ([s, n], i) => {
    const ev = p.ev.filter((e) => e.cells.some((c) => c.startsWith(s + "-"))),
      f = facts[s],
      g = p.g2
    return `<li style="--i:${i}" class="${ev.length || f ? "has" : ""}"><div class="ico">${STAGE_ICON[s]}</div><h3>${n}</h3>${wheel(g, [s])}<ul>${f ? line({ lv: 1, t: f }) : ""}${ev.map(line).join("")}${ev.length || f ? "" : `<li class="ev mu">${mark(0)}<span>Not known yet</span></li>`}</ul></li>`
  }
  return `<div class="tl play"><div class="tlh"><h3>How it gets to you</h3><button class="sec" type="button" data-play>Play again</button></div><ol class="stops">${STAGES.slice(1).map(stop).join("")}</ol>
 <ul class="key" style="margin-top:20px">${[3, 2, 1, 0].map((l) => `<li>${mark(l)}${LEVEL[l][0]}</li>`).join("")}<li class="mu">Each hexagon: ${AREAS.map((a) => a[1].split(" ")[0].toLowerCase()).join(", ")}, clockwise from the top.</li></ul></div>`
}
const company = (p) =>
  `<ul class="evs">${
    p.ev
      .filter((e) => e.scope)
      .map(line)
      .join("") || `<li class="ev">${mark(0)}Not known yet</li>`
  }</ul>`
const colorDots = (p) =>
  p.k
    ? `<p class="dotz named">${p.k.map((k) => `<span><i style="background:${k[1]}"></i>${esc(k[0])}</span>`).join("")}</p>`
    : ""
const vague = (p) => {
  const v = p.s.filter((c) => VAGUE.includes(c))
  return v.length
    ? `<h2>Words we don’t count</h2><p class="sub">The brand also says ${esc(v.join(", "))}. Those don’t point to anything we can check.</p>`
    : ""
}
function quick(p) {
  $("#dlg").innerHTML =
    `<div class="dh">${photo(p.im, 250)}<div><span class="mu">${esc(p.b || maker(p.by))}</span><h2 id="dt">${esc(p.n)}</h2><b>${p.pm ? "From " : ""}${esc(money(p))}</b>${p.zn ? ` &nbsp; ${p.zn} sizes` : ""}${p.r ? ` &nbsp; ★ ${p.r[0]} from ${p.r[1].toLocaleString()} reviews` : ""}<p class="acts"><a class="cta" href="/products/${p.id}">See full details</a>${heart(p)}</p></div><button class="x" type="button" data-close aria-label="Close">×</button></div>
 ${timeline(p)}<div class="two"><div>${mine(p)}<h3>The company</h3>${company(p)}</div><div>${p.k ? "<h3>Colors</h3>" + colorDots(p) : ""}</div></div>`
  const d = $("#dlg")
  if (!d.open) d.showModal()
  d.scrollTop = 0
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(shopS || S))
  } catch (e) {}
}
function draw(keep) {
  if (view === "favorites") S.fav = true
  if (!mixed) P.sort((a, b) => a.at - b.at)
  mixed = true
  pick()
  if (keep !== "more" && keep !== "loaded") shown = 24
  want()
  const f = document.activeElement?.id
  drawList()
  drawMap()
  drawQuiz()
  drawMenu()
  // Don't redraw a box someone is typing in just because more products arrived.
  if (keep !== "typing" && !(keep === "loaded" && $("#side input:is([type=text],[type=number]):focus"))) drawSide()
  if (f) {
    const e = byElement(f)
    if (e && e !== document.activeElement) e.focus({ preventScroll: true })
  }
  save()
}
// Sizes, scents and the rest belong to a category, so they go when no picked category has them.
function fitCategory() {
  const there = P.filter((p) => S.cat.includes(p.c)),
    keep = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => there.some((p) => p.f[k] != null)))
  S.type = S.type.filter((t) => there.some((p) => kinds(p).includes(t)))
  S.facets = keep(S.facets)
  S.dims = keep(S.dims)
}
function togFacet(k, v) {
  const next = (S.facets[k] || []).includes(v) ? S.facets[k].filter((x) => x !== v) : [...(S.facets[k] || []), v]
  next.length ? (S.facets[k] = next) : delete S.facets[k]
}
const tog = (k, v) => (S[k] = S[k].includes(v) ? S[k].filter((x) => x !== v) : [...S[k], v])

root.addEventListener("click", (e) => {
  const t = e.target.closest(
    "[data-a],[data-c],[data-val],[data-move],[data-l],[data-col],[data-step],[data-go],[data-reset],[data-x],[data-fav],[data-quick],[data-off],[data-close],[data-play]",
  )
  if (!t) return
  const d = t.dataset
  if (d.a) toggleArea(d.a)
  else if (d.c) {
    toggleCell(d.c)
    say(d.c)
  } else if (d.val) {
    if (S.vals.includes(d.val) || S.vals.length < MOST) tog("vals", d.val)
    S.on = true
    draw()
  } else if (d.move) {
    const i = S.vals.indexOf(d.move),
      j = i + +d.by
    ;[S.vals[i], S.vals[j]] = [S.vals[j], S.vals[i]]
    draw()
    const b = $(`[data-move="${d.move}"][data-by="${d.by}"]`)
    ;(b.disabled ? $(`[data-move="${d.move}"]:not(:disabled)`) : b)?.focus()
  } else if (d.l) {
    S.proof = +d.l
    S.on = true
    draw()
  } else if (d.col) {
    tog("colors", d.col)
    draw()
  } else if (d.step) {
    S.step = +d.step
    drawQuiz()
    save()
  } else if ("go" in d) $("#shop").scrollIntoView()
  else if ("reset" in d) {
    S = { ...DEF(), prof: S.prof }
    draw()
  } else if (d.x?.startsWith("facet:")) {
    togFacet(d.x.slice(6), d.v)
    draw()
  } else if (d.x?.startsWith("dim:")) {
    delete S.dims[d.x.slice(4)]
    draw()
  } else if (d.x === "cells") {
    S.cells = []
    draw()
  } else if (d.x) {
    Array.isArray(S[d.x]) ? tog(d.x, d.v) : (S[d.x] = DEF()[d.x])
    if (d.x === "cat") fitCategory()
    draw()
  } else if (d.fav) toggleFav(d.fav)
  else if (d.quick) quick(byId.get(d.quick))
  else if ("off" in d) {
    S.on = false
    draw()
  } else if ("close" in d) $("#dlg").close()
  else {
    const l = t.closest(".tl")
    l.classList.remove("play")
    void l.offsetWidth
    l.classList.add("play")
  }
})
$("#dlg").addEventListener("click", (e) => {
  if (e.target === e.currentTarget || e.target.closest("a")) e.currentTarget.close()
})
root.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".c")) {
    e.preventDefault()
    const c = e.target.dataset.c
    toggleCell(c)
    say(c)
    $(`[data-c="${c}"]`)?.focus()
  }
})
$("#map").addEventListener("pointerover", (e) => {
  const c = e.target.dataset?.c
  if (c) say(c)
})
$("#map").addEventListener("pointerleave", () => say())
root.addEventListener("change", (e) => {
  const t = e.target,
    i = t.id
  if (t.dataset.facet) togFacet(t.dataset.facet, t.value)
  else if (t.dataset.addfacet) t.value && togFacet(t.dataset.addfacet, t.value)
  else if (t.dataset.shop) tog("shops", t.dataset.shop)
  else if (t.dataset.label) tog("labels", t.dataset.label)
  else if (t.dataset.goalOn) tog("goals", t.dataset.goalOn)
  else if (i === "on" || i === "all" || i === "fav" || i === "fresh") S[i] = t.checked
  else if (i === "co") {
    S.co = t.checked
    if (t.checked) S.lv = 3
  } else if (i === "aud") {
    S.lv = t.checked ? 3 : 0
    if (!t.checked) S.co = false
  } else if (t.name === "rate") S.rate = t.value
  else if (t.dataset.in) tog(t.dataset.in, t.value)
  else if (t.dataset.add && t.value) {
    tog(t.dataset.add, t.value)
  } else if (i === "prof") S.prof = t.checked
  else if (["cur", "sort"].includes(i)) S[i] = t.value
  else return
  draw()
})
// ---- pop-up on the marks
const tip = document.createElement("div")
tip.id = "tip"
let tipFor = null,
  tipT
function hideTip() {
  clearTimeout(tipT)
  tipFor?.setAttribute("aria-expanded", "false")
  tipFor = null
  tip.remove()
}
function showTip(b) {
  clearTimeout(tipT)
  if (tipFor === b && tip.isConnected) return
  hideTip()
  tipFor = b
  b.setAttribute("aria-expanded", "true")
  const l = +b.dataset.lv,
    id = b.dataset.goal || "",
    g = id.startsWith("cert:") ? Object.values(GOAL).find((g) => g.of.includes(id.slice(5)) && g.w?.[l]) : GOAL[id]
  const used = g ? g.of.filter((k) => EV[k] && EV[k].lv === l) : []
  let row = used.map((k) => "lab-" + k).find((i) => byElement(i))
  const cert = id.startsWith("cert:") && id.slice(5)
  if (cert && byElement("lab-" + cert)) row = "lab-" + cert
  const text =
    CERT_WHY[cert] ||
    (g
      ? g.w?.[l] ||
        `The brand or seller says “${g.of.map((k) => (EV[k] ? EV[k].t.toLowerCase() : k)).join("” or “")}”, and we haven’t seen outside proof.`
      : LEVEL[l][1] + ".")
  tip.innerHTML = `<b>${LEVEL[l][0]}</b><p>${esc(text)}</p><a href="/labels" data-lab="${row || "lab-lv" + l}">Learn more<span class="vh"> about which labels are actually audited</span></a>`
  b.after(tip)
  place()
}
function place() {
  const r = tipFor.getBoundingClientRect(),
    w = tip.offsetWidth,
    h = tip.offsetHeight,
    up = r.bottom + h + 12 > innerHeight
  tip.style.left = Math.max(10, Math.min(r.left - 16, innerWidth - w - 10)) + "px"
  tip.style.top = (up ? Math.max(10, r.top - h - 6) : r.bottom + 6) + "px"
}
const later = () => {
  if (tipFor?.matches(":focus-visible") || tip.contains(document.activeElement)) return
  clearTimeout(tipT)
  tipT = setTimeout(hideTip, 250)
}
root.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return
  const b = e.target.closest?.(".why")
  if (b) showTip(b)
  else if (e.target.closest?.("#tip")) clearTimeout(tipT)
  else if (tipFor) later()
})
root.addEventListener("focusin", (e) => {
  const b = e.target.closest?.(".why")
  if (b) showTip(b)
  else if (tipFor && !e.target.closest?.("#tip")) hideTip()
})
root.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && tipFor) {
    const b = tipFor
    b.focus()
    hideTip()
  }
})
addEventListener(
  "scroll",
  () => {
    if (!tipFor) return
    const y = tipFor.getBoundingClientRect().top
    ;(y < 0 || y > innerHeight) && document.activeElement !== tipFor ? hideTip() : place()
  },
  { passive: true },
)
root.addEventListener("click", (e) => {
  const l = e.target.closest("[data-lab]"),
    b = e.target.closest(".why")
  if (l) {
    e.preventDefault()
    if (view === "labels") (hideTip(), toLabel(l.dataset.lab))
    else {
      labelTo = l.dataset.lab
      hideTip()
      go("/labels")
    }
  } else if (b) showTip(b)
  else if (tipFor && !e.target.closest("#tip")) hideTip()
})
// Highlights one row on the labels page.
function toLabel(id) {
  const row = byElement(id)
  root.querySelectorAll(".lit").forEach((x) => x.classList.remove("lit"))
  row.classList.add("lit")
  row.tabIndex = -1
  row.focus({ preventScroll: true })
  row.scrollIntoView({ block: id.startsWith("lab-lv") ? "start" : "center", behavior: "instant" })
}
let tm
root.addEventListener("input", (e) => {
  const i = e.target.id,
    k = e.target.dataset.dim
  if (k) {
    clearTimeout(tm)
    tm = setTimeout(() => {
      const next = [0, 1].map((n) => $(`#d-${k}-${n}`).value.trim())
      next.some(Boolean) ? (S.dims[k] = next) : delete S.dims[k]
      draw("typing")
    }, 220)
  } else if (["q", "avoid", "min", "max"].includes(i)) {
    clearTimeout(tm)
    tm = setTimeout(() => {
      S[i] = e.target.value.trim()
      draw("typing")
    }, 220)
  }
})
$("#side").addEventListener(
  "toggle",
  (e) => {
    const g = e.target.dataset?.g
    if (g) e.target.open ? openS.add(g) : openS.delete(g)
  },
  true,
)
$("#more").addEventListener("click", () => {
  shown += 24
  drawList()
})
$("#quiz").addEventListener("submit", (e) => e.preventDefault())
$("#fb").addEventListener("click", (e) => {
  const o = $("#side").classList.toggle("open")
  e.target.textContent = o ? "Hide filters" : "Show filters"
  e.target.setAttribute("aria-expanded", o)
})

$("#todo").innerHTML = UNCLEAR.map(
  ([n, y, u, s]) =>
    `<p><b>${esc(n)}</b><br>${esc(y)} <a href="${esc(u)}" target="_blank" rel="noopener">${esc(s)}</a></p>`,
).join("")
$("#tiers").innerHTML = [3, 2, 1]
  .map(
    (l) =>
      `<div id="lab-lv${l}"><h3>${mark(l)}${LEVEL[l][0]}</h3><p class="mu">${LEVEL[l][1]}.</p><ul>${LABELS.filter(
        (x) => x.lv === l,
      )
        .map(
          (x) =>
            `<li${x.k ? ` id="lab-${x.k}"` : ""}><b>${esc(x.n)}${x.k ? ` <span class="mu sm" data-n="${x.k}"></span>` : ""}</b><p>${esc(x.y)} <a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.s)}</a>${x.seen ? "" : '<br><small class="mu">Not confirmed on the source page yet</small>'}</p></li>`,
        )
        .join("")}</ul></div>`,
  )
  .join("")

// ---- product page
const FIELDS = {
  ingredients: "Ingredients",
  active_ingredients: "Active ingredients",
  allergens: "Allergens",
  warnings: "Warnings",
  supplement_facts: "Supplement facts",
  serving_size: "Serving size",
  other_ingredients: "Other ingredients",
  serving_count: "Servings",
  key_nutrients: "Key nutrients",
  sold_through: "Sold through",
  dietary: "Diet",
  testing_mark_claimed: "Testing the brand claims, not checked by us",
  lot_test_link: "Lab results the brand links to",
  certificate_link: "Lab report the brand links to",
  sizes_available: "Sizes in stock",
  clothing_size: "Sizes made",
  shoe_size: "Shoe sizes made",
  shoe_size_scale: "Size chart",
  shoe_width: "Shoe width",
  fit: "Fit",
  length: "Length",
  rise: "Rise",
  inseam: "Inseam",
  sleeve: "Sleeve",
  neckline: "Neckline",
  heel_height: "Heel height",
  gender_or_audience: "Made for",
  age_range: "Age",
  phone_model: "Fits these phones",
  materials: "Materials",
  material: "Main materials",
  material_percentages: "What it’s made of",
  other_part_materials: "Other parts",
  shoe_materials: "Parts of the shoe",
  part_materials: "What each part is made of",
  fill: "Filling",
  wood_type: "Wood",
  weave: "Weave",
  mattress_type: "Kind of mattress",
  mattress_height: "Mattress height",
  rug_construction: "How the rug is made",
  pile_height: "Pile height",
  wax_type: "Wax",
  wick: "Wick",
  scent_notes: "Scent notes",
  bulb_base: "Bulb base",
  max_watts: "Most watts",
  lumens: "Brightness in lumens",
  location_rating: "Safe in damp or wet places",
  fabric_weight: "Fabric weight",
  origin_claim: "Where it’s made",
  place_of_sourcing: "Sourced from",
  packaging_material: "Packaging material",
  packaging: "Packaging",
  packaging_recyclable: "Recyclable packaging",
  packaging_refillable: "Refillable packaging",
  size: "Size",
  volume: "Volume",
  net_weight: "Net weight",
  unit_count: "Count",
  pack_count: "Pack of",
  colors_available: "Colors in stock",
  color: "Color",
  scent: "Scent",
  flavor: "Flavor",
  dimensions: "Dimensions",
  width: "Width",
  depth: "Depth",
  height: "Height",
  capacity: "Holds",
  weight_capacity: "Weight it holds",
  coating: "Coating",
  free_of: "Made without",
  oven_max_temperature: "Oven safe up to",
  induction: "Works on induction",
  warranty: "Warranty",
  bed_size: "Bed size",
  thread_count: "Thread count",
  firmness: "Firmness",
  seats: "Seats",
  room: "Room",
  assembly: "Assembly",
  finish: "Finish",
  metal: "Metal",
  stone: "Stone",
  skin_type: "Skin type",
  hair_type: "Hair type",
  spf: "Sun protection",
  absorbency: "Absorbency",
  animal: "Animal",
  life_stage: "Life stage",
  use: "Use it for",
  loads: "Loads",
  burn_time: "Burn time",
  roast: "Roast",
  caffeine: "Caffeine",
  dishwasher_safe: "Dishwasher safe",
  dishwasher_note: "In the dishwasher",
  microwave_safe: "Microwave safe",
  oven_safe: "Oven safe",
  leakproof: "Leakproof",
  leak_resistance_note: "Leaks",
  insulated: "Insulated",
  directions: "How to use it",
  care: "Care",
  claims: "Product claims",
  ownership_claim: "Ownership",
  handmade_or_batch: "How it’s made",
  iso_standards: "ISO standards named",
  barcode: "Barcode",
}
const PART = { "other color": "In another color", other: "Another part" }
const fieldText = (k, v) =>
  k === "origin_claim"
    ? "“" + v + "”"
    : k === "other_part_materials" || k === "shoe_materials" || k === "part_materials"
      ? [v]
          .flat()
          .map((x) => `${PART[x.part] || cap(x.part)}: ${plainText(x.percentages || x.materials)}`)
          .join("\n")
      : /recyclable|refillable/.test(k)
        ? "Yes, says the brand"
        : /_safe$|leakproof|insulated|induction/.test(k)
          ? cap(String(v))
          : plainText(v)
const cap = (s) => s[0].toUpperCase() + s.slice(1)
// Amounts are kept as { inches: 5, original: '5" wide' }, so the listing's own words are shown.
const plainText = (v) =>
  Array.isArray(v)
    ? uniq(v.map(plainText)).filter(Boolean).join(", ")
    : v && typeof v === "object"
      ? (v.original ??
        Object.entries(v)
          .map(([k, x]) => `${cap(k.replaceAll("_", " "))}: ${plainText(x)}`)
          .join("\n"))
      : String(v ?? "")
const isLink = (u) => /^https:\/\//.test(u || "")
const asOf = (c) =>
  c.certification === "B Corp" ? "per June 2025 data" : c.data_as_of ? "data from " + c.data_as_of : ""
const covers = (c) =>
  c.certification === "B Corp"
    ? "Covers the company, not this product."
    : c.certification === "USDA Organic"
      ? "Covers the business operation. It does not mean this product is organic."
      : /^named product/i.test(c.scope || "")
        ? `Covers this product, listed as “${c.certified_product}”.`
        : c.scope
          ? "Covers: " + c.scope + "."
          : ""
const cert = (c) =>
  `<div class="cert"><b>${esc(c.label)}</b>${asOf(c) ? ", " + esc(asOf(c)) : ""}<p>${esc(covers(c))} Certifier: ${esc(c.certifier)}.</p>${isLink(c.evidence_link) ? `<p><a href="${esc(c.evidence_link)}" target="_blank" rel="noopener noreferrer">See the certifier’s listing</a></p>` : ""}</div>`
const buy = (s) =>
  `<a class="cta" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${s.seller_type === "amazon" ? "Buy on Amazon" : s.seller_type === "brand" ? "Buy from the brand" : `Buy at ${esc(s.seller)}`}</a>`
// Other sizes of the same item, each with its own page.
const sizeChoice = (p) =>
  p.sizes
    ? `<h2>Size</h2><div class="pills sizes">${p.sizes.map((s) => `<a href="/products/${s.id}"${s.id === p.id ? ' aria-current="page"' : ""}><span>${esc(s.label)}${s.price == null ? "" : `<span>${esc(money({ p: s.price, u: s.currency }))}</span>`}</span></a>`).join("")}</div>`
    : ""
// Other colors or styles of the same item. Picking one changes the photo, the price and the link to the shop.
const versionChoice = (p) => {
  const all = p.details.versions
  if (!all) return ""
  const kind = esc(p.details.version_kind || "Style"),
    // Some shops give every one the same name, so there the photos are the choice.
    same = new Set(all.map((v) => v.name)).size === 1,
    on = Math.max(
      0,
      all.findIndex((v) => v.own),
    )
  const button = (v, i) => {
    const pic = okImg(v.image_url)
    const note =
      v.available === false ? "Out of stock when checked" : v.price > 0 ? money({ p: v.price, u: p.currency }) : ""
    const name = same && pic ? "" : esc(v.name)
    return `<button type="button" data-ver="${i}" aria-pressed="${i === on}"${name ? "" : ` aria-label="${kind} ${i + 1}${note ? ", " + esc(note) : ""}"`}>${pic ? `<img src="${esc(small(v.image_url, 120))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}${name || note ? `<span>${name}${note ? `<span>${esc(note)}</span>` : ""}</span>` : ""}</button>`
  }
  return `<h2>${kind}</h2><div class="pills vers">${all.map(button).join("")}</div>`
}
const host = (u) => (isLink(u) ? new URL(u).hostname.replace(/^www\./, "") : "")
function pickVersion(box, p, i) {
  const v = p.details.versions[i],
    to = v.source_url || v.url
  box.querySelectorAll("[data-ver]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.ver === i))
  box.querySelector(".main").innerHTML = photo(v.own ? p.images[0] || v.image_url : v.image_url, 900)
  // The small photos are of the page's own one.
  box.querySelector(".thumbs").hidden = !v.own
  box.querySelector(".price").textContent = money({ p: v.price > 0 ? v.price : p.price, u: p.currency })
  // Only the link to the shop that sells this version changes, not one to Amazon.
  if (isLink(to)) for (const a of box.querySelectorAll(".acts .cta")) if (host(a.href) === host(to)) a.href = to
}
// Left out when another line already says it.
const repeats = (k, d) =>
  (k === "clothing_size" || k === "shoe_size" ? plainText(d[k]) === plainText(d.sizes_available) : false) ||
  (k === "color" && d.colors_available) ||
  (k === "material" && (d.materials || d.material_percentages)) ||
  (k === "size" && plainText(d.size) === plainText(d.sizes_available))
const get = async (path) => {
  const r = await fetch("/catalog/" + path)
  if (r.status === 404) return null
  if (!r.ok) throw new Error("The product list answered " + r.status)
  return r.json()
}
const GONE = Symbol("no longer listed")
async function showProduct(id) {
  const p = (await get(`p/${id.slice(0, 3)}.json`))?.[id]
  if (product !== id) return
  if (!p) throw GONE
  let v = p.record && prep(p.record)
  if (v?.m) moveFav(id, v.m, v.c)
  if (!v) {
    await info()
    await piece(p.category, p.part)
    if (product !== id) return
    v = byId.get(id)
  }
  if (!v) throw GONE
  document.title = `${p.name} - MOMM`
  const keys = Object.keys(FIELDS).filter(
      (k) => p.details[k] != null && !repeats(k, p.details) && plainText(p.details[k]),
    ),
    certs = [...p.productCertifications, ...p.certifications]
  $("#product").innerHTML =
    `<div class="in"><a class="back" href="/products">Back to products</a><div class="det"><div><div class="main">${photo(p.images[0], 900)}</div><div class="thumbs">${p.images
      .slice(1, 5)
      .map((i) => photo(i, 250))
      .join("")}</div></div>
 <div><span class="mu">${esc(p.brand ? p.brand + (p.soldBy ? `, sold by ${p.soldBy}` : "") : maker(p.soldBy))}</span><h1 tabindex="-1">${esc(p.name)}</h1><p class="price">${esc(money({ p: p.price, u: p.currency }))}</p><p class="sub">${p.date && p.price != null ? `Price checked on ${esc(new Date(p.date).toLocaleDateString("en-US", { dateStyle: "long" }))}.` : ""}${v.r ? ` Rated ${v.r[0]} out of 5 from ${v.r[1].toLocaleString()} customer ratings.` : ""}${p.available === false ? " Out of stock when checked." : ""}</p>
 ${versionChoice(p)}${sizeChoice(p)}<p class="acts">${(p.shops || []).map(buy).join("") || '<span class="mu">We don’t have a store link for this one yet.</span>'}${heart(v)}</p>${/^Color/.test(p.details.version_kind) ? "" : colorDots(v)}
 ${mine(v)}<h2>The company</h2>${company(v)}</div></div></div>
 <div class="in">${timeline(v)}</div>
 <div class="in two"><div><h2>Certificates</h2>${certs.map(cert).join("") || '<p class="sub">We haven’t matched this product or brand to a certification list yet.</p>'}${vague(v)}</div>
 <div><h2>What the listing says</h2>${keys.length ? `<p class="sub">These statements come from the brand or seller. MOMM has not verified them.</p><dl>${keys.map((k) => `<dt>${FIELDS[k]}</dt><dd>${isLink(p.details[k]) ? `<a href="${esc(p.details[k])}" target="_blank" rel="noopener noreferrer">Open it</a>` : esc(fieldText(k, p.details[k]))}</dd>`).join("")}</dl>` : '<p class="sub">Details such as ingredients and origin haven’t been collected for this product yet.</p>'}</div></div>`
  $("#product .vers")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ver]")
    if (b) pickVersion($("#product"), p, +b.dataset.ver)
  })
  $("#product h1").focus({ preventScroll: true })
}

// ---- pages
let shopY = 0,
  view = null, // shop, favorites, product, labels or profile
  product = null,
  shopS = null, // the shop's own choices, put aside while favorites are open
  asked = "",
  unknown = "", // a category someone asked for that we don't have
  labelTo = null
let go = (path) => location.assign(path)
export const onNavigate = (f) => (go = f)
const TITLES = {
  shop: "Shop your values - MOMM",
  favorites: "Favorites - MOMM",
  labels: "Which labels are actually audited - MOMM",
  profile: "My shopping profile - MOMM",
}
const VIEWS = {
  "/products": "shop",
  "/favorites": "favorites",
  "/labels": "labels",
  "/shopping-profile": "profile",
}
const top = () => scrollTo({ top: 0, behavior: "instant" })
// Called with the address each time it changes.
export async function route(path, search = "") {
  const id = /^\/products\/([0-9a-f]+)$/.exec(path)?.[1] || null,
    next = path.startsWith("/products/") ? "product" : VIEWS[path],
    was = view
  if (!next || (next === was && id === product && search === asked)) return
  hideTip()
  closeMenu()
  $("#dlg").close()
  view = next
  product = id
  asked = search
  $("#finder").hidden = next !== "shop" && next !== "favorites"
  $("#values").hidden = next !== "shop"
  $("#product").hidden = next !== "product"
  $("#labels").hidden = next !== "labels"
  $("#profile").hidden = next !== "profile"
  if (next === "favorites" && !shopS) {
    shopS = S
    S = { ...DEF(), vals: S.vals, proof: S.proof, fav: true }
  } else if (next !== "favorites" && shopS) {
    S = { ...shopS, vals: S.vals }
    shopS = null
  }
  if (next === "product") {
    // Changing the size keeps the page where it is.
    if (was !== "product" || !$(`#product .sizes a[href="${path}"]`)) {
      top()
      $("#product").innerHTML = '<div class="in"><p class="doc">Loading product</p></div>'
    }
    return showProduct(id || "").catch((x) => product === id && fail(x))
  }
  document.title = TITLES[next]
  const ask = new URLSearchParams(search),
    group = ask.get("category"),
    q = ask.get("search")
  // A new search or category starts fresh, so an old one can't hide what was asked for. Values stay.
  if (group || q) S = { ...DEF(), vals: S.vals, cells: S.cells, proof: S.proof, on: S.on, prof: S.prof }
  if (q) S.q = q
  try {
    await info()
  } catch (x) {
    return view === next && fail(x)
  }
  if (view !== next) return
  S.cat = S.cat.filter((c) => allCats.includes(c))
  unknown = ""
  if (group) {
    const is = (n) => n.toLowerCase() === group.toLowerCase()
    S.cat = (MENU.find(([n]) => is(n))?.[1] || [group]).flatMap((c) =>
      allCats.filter((x) => x.toLowerCase() === c.toLowerCase()),
    )
    if (!S.cat.length) unknown = group
  }
  if (next === "shop" || next === "favorites") draw()
  else {
    drawMenu()
    drawInfo()
    parts(allCats).then(drawInfo, () => {})
  }
  if (labelTo && next === "labels") toLabel(labelTo)
  else if (next === "labels" || next === "profile") {
    top()
    $(`#${next} h1`).focus({ preventScroll: true })
  } else if (group || q || ask.has("shop")) $("#shop").scrollIntoView({ behavior: "instant" })
  else scrollTo({ top: next === "shop" && was === "product" ? shopY : 0, behavior: "instant" })
  labelTo = null
}
// Remembers how far down the list a shopper was when they open a product.
addEventListener(
  "scroll",
  () => {
    if (view === "shop" && root.isConnected && !$("#finder").hidden) shopY = scrollY
  },
  { passive: true },
)
function fail(x) {
  $("#finder").hidden = $("#labels").hidden = $("#profile").hidden = true
  $("#product").hidden = false
  $("#product").innerHTML =
    x === GONE
      ? `<div class="in"><div class="doc"><h1 tabindex="-1">This product is no longer listed</h1><p>It may have sold out for good, or the brand may have changed it.</p><p><a href="/products">See all products</a></p></div></div>`
      : `<div class="in"><div class="doc"><h1 tabindex="-1">The products couldn’t load</h1><p>Check your connection, then reload this page.</p></div></div>`
  if (x === GONE) document.title = "No longer listed - MOMM"
  else console.error(x)
}

// A favorite saved as one size now belongs to the product that lists all of them.
function moveFav(id, to, category) {
  if (!favs.delete(id)) return
  favs.add(to)
  FAVORITES.items = FAVORITES.items
    .map((i) => (i.product_id === id ? { ...i, product_id: to, category } : i))
    .filter((i, at, all) => all.findIndex((x) => x.product_id === i.product_id) === at)
}

// ---- products, in one file per category so a phone only loads what it needs
let byId = new Map(),
  facts = null,
  busy = false,
  mixed = true
const proofs = {}
const files = new Map(),
  loaded = new Set()
const complete = () => allCats.length > 0 && loaded.size === allCats.length
const info = () =>
  (facts ??= get("info.json").then(
    (j) => {
      if (!j) throw new Error("There is no product list")
      allCats = j.categories.map((c) => c.name)
      for (const c of j.categories) files.set(c.name, { ...c, count: c.parts || 1, wait: [], done: 0 })
      allCats.sort((a, b) => (a === "Other") - (b === "Other") || a.localeCompare(b))
    },
    (x) => {
      facts = null
      throw x
    },
  ))
// A list file has one column per field, to keep it small. A field that few products have is stored by position.
function rows(columns, c) {
  const keys = Object.keys(columns || {})
  return (columns?.id || []).map((_, i) => {
    const p = { c }
    for (const k of keys) if (columns[k][i] != null) p[k] = columns[k][i]
    return p
  })
}
// Loads one file of a category, once. A long category comes in several, best products first.
function piece(name, i = 0) {
  const f = files.get(name)
  if (!f) return Promise.resolve()
  return (f.wait[i] ??= get(`list/${f.file}${i ? "-" + (i + 1) : ""}.json`).then(
    (j) => {
      const more = rows(j, name).map(prep)
      // Each category is in its own best-first order. This mixes the categories instead of listing one after another.
      const before = i * Math.ceil(f.products / f.count)
      more.forEach((p, n) => (p.at = (before + n) / f.products))
      P = P.concat(more)
      mixed = false
      for (const p of more) {
        byId.set(p.id, p)
        for (const id of p.z || []) {
          byId.set(id, p)
          moveFav(id, p.id, p.c)
        }
        for (const e of p.ev) for (const g of USES[e.k] || []) (proofs[g] ||= new Set()).add(e.lv)
      }
      if (++f.done === f.count) loaded.add(name)
      for (const g in proofs) LV[g] = [3, 2, 1].filter((l) => proofs[g].has(l))
    },
    (x) => {
      delete f.wait[i]
      throw x
    },
  ))
}
// Loads all of one category.
const part = (name) => Promise.all(Array.from({ length: files.get(name)?.count || 0 }, (_, i) => piece(name, i)))
const parts = (names) => Promise.all(names.map(part))
const START = "Clothing"
// Loads whatever the open page needs and redraws after the first file and after the last.
function want() {
  const saved = FAVORITES.items.map((i) => i.category),
    names =
      view === "favorites"
        ? saved.every((c) => files.has(c)) &&
          !FAVORITES.items.some((i) => loaded.has(i.category) && !byId.has(i.product_id))
          ? uniq(saved)
          : allCats
        : S.cat.length
          ? S.cat
          : allCats,
    left = names.filter((n) => !loaded.has(n)),
    asked = names.join()
  busy = left.length > 0
  if (!busy || asked === waiting) return
  waiting = asked
  const redraw = () => waiting === asked && $("#finder").hidden === false && draw("loaded")
  // One file comes first, so there is something to look at while the rest load.
  const first = left.includes(START) ? START : left[0]
  piece(first)
    .then(() => {
      if (left.length > 1 || files.get(first).count > 1) redraw()
      return new Promise((painted) => setTimeout(painted, 50))
    })
    .then(() => parts(left))
    .then(
      () => {
        if (waiting !== asked) return
        waiting = null
        if (view === "shop" || view === "favorites") draw("loaded")
      },
      (x) => {
        if (waiting !== asked) return
        waiting = null
        if (view === "shop" || view === "favorites") fail(x)
      },
    )
}
let waiting = null
function drawInfo() {
  root.querySelectorAll("#labels [data-n]").forEach((s) => {
    const n = complete() ? count((p) => p.e.includes(s.dataset.n)) : 0
    s.textContent = n
      ? n.toLocaleString() + (EV[s.dataset.n].scope ? " products from these companies" : " products")
      : ""
  })
  drawProfile()
}
$("#sort").value = S.sort
pick()
drawMap()
drawQuiz()
drawMenu()
