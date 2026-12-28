// The values map, quiz, filters, product list and product page.
const $ = (s) => document.querySelector(s),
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
  areas: [],
  stages: STAGES.map((s) => s[0]),
  cells: null,
  proof: 1,
  on: false,
  all: false,
  fav: false,
  goals: [],
  labels: [],
  colors: [],
  season: "",
  only: "",
  lv: 0,
  co: false,
  cat: "",
  cur: "USD",
  min: "",
  max: "",
  rate: "",
  made: "",
  avoid: "",
  brand: "",
  q: "",
  type: "",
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
  LV = {},
  shown = 24,
  list = []
// Saved choices from the first version used certificate names.
const fix = (s) => ({
  ...DEF(),
  ...s,
  goals: (s.goals || []).filter((k) => GOAL[k]),
  labels: (s.labels || []).filter((k) => CERTS.includes(k)),
  colors: (s.colors || []).filter((k) => COLORS[k]),
  facets: Object.fromEntries(Object.entries(s.facets || {}).filter(([k, v]) => FACET[k] && v.length)),
  shops: (s.shops || []).filter((k) => SHOPS[k]),
})
const KEY = "momm-values-v1"
try {
  const o = JSON.parse(localStorage.getItem(KEY))
  if (o) S = fix({ ...S, ...o })
} catch (e) {}
// The picked map pieces, and the areas they belong to. Worked out once per change, not per product.
let picked = new Set(),
  areas = []
const cells = () => picked,
  wanted = () => areas
function pick() {
  picked = new Set(S.cells || S.areas.flatMap((a) => S.stages.map((s) => cell(s, a))))
  areas = uniq([...picked].map((c) => c.split("-")[1]))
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
        x: `The brand says “${c}”`,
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
  p.cn = (p.k || []).map((k) => colorName(k[1]))
  p.gl = {}
  for (const e of p.ev) for (const g of USES[e.k] || []) p.gl[g] = Math.max(p.gl[g] || 0, e.lv)
  return p
}

// ---- filters
function hit(p) {
  const cs = cells(),
    a = new Set()
  for (const c in p.g2) if (cs.has(c) && p.g2[c] >= S.proof) a.add(c.split("-")[1])
  return a
}
function test(p, skip) {
  if (!words.every((w) => p.low.includes(w))) return 0
  if (S.fav && !favs.has(p.id)) return 0
  if ((S.cat && p.c !== S.cat) || (S.brand && p.b !== S.brand) || (S.made && p.w !== S.made)) return 0
  if (S.type && p.t !== S.type) return 0
  for (const k in S.facets) {
    if (skip === "facet:" + k) continue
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
    if (p.p == null || p.u !== S.cur || (S.min !== "" && p.p < +S.min) || (S.max !== "" && p.p > +S.max)) return 0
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
  if (S.season && !(p.k && p.k.some((k) => suits(k[1], S.season)))) return skip === "color" && !p.k ? 1 : 0
  if (S.only && p.o !== S.only) return skip === "only" && !p.o ? 1 : 0
  if (S.on && S.areas.length) {
    p.hs = hit(p)
    const w = wanted()
    if (w.length && (S.all ? p.hs.size < w.length : !p.hs.size)) return 0
  } else p.hs = new Set()
  return 1
}
// A new brand launched or was founded in the last two years, by its own stated date.
const now = new Date()
const isNew = (p) => p.y != null && p.y > now.getFullYear() + now.getMonth() / 12 - 2
const score = (p) => {
  const cs = cells()
  let t = 0
  for (const c in p.g2) if (cs.has(c) && p.g2[c] >= S.proof) t += p.g2[c] * p.g2[c] * 0.6
  return p.hs.size * 10 + Math.min(t, 9) + (p.r && p.r[1] > 19 ? p.r[0] / 2 : 0)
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
  const cs = cells(),
    n = {}
  for (const p of P) for (const c in p.g2) if (p.g2[c] >= S.proof) n[c] = (n[c] || 0) + 1
  const mx = Math.log(1 + Math.max(1, ...Object.values(n)))
  // Striped pieces have no data behind them, so they don't read as a poor score.
  const stripes = (id, base) =>
    `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${base}"/><path d="M0 0V8" stroke="light-dark(#b9c5d2,#4d617c)" stroke-width="2.5"/></pattern>`
  let h = `<defs>${stripes("none", "light-dark(#f1f5f8,#1c2a3f)")}${stripes("none-on", "light-dark(#c9ece8,#17494a)")}</defs>`
  AREAS.forEach(([a, an], k) => {
    STAGES.forEach(([s, sn], i) => {
      const c = cell(s, a),
        on = cs.has(c),
        q = n[c] || 0
      h += `<polygon class="c" tabindex="0" role="button" aria-pressed="${on}" data-c="${c}" points="${poly(R0 + i * RW, R0 + (i + 1) * RW, k)}" fill="${P.length && !q ? `url(#none${on ? "-on" : ""})` : on ? `color-mix(in oklab,#12a594 ${Math.round(35 + (65 * Math.log(1 + q)) / mx)}%,light-dark(#fff,#0f2f33))` : "light-dark(#fff,#26354c)"}" aria-label="${sn}, ${an}: ${q ? q + " products" : "no data yet"}"/>`
    })
    const m = [(pt(1, k)[0] + pt(1, k + 1)[0]) / 2, (pt(1, k)[1] + pt(1, k + 1)[1]) / 2],
      ix = m[0] * (k % 3 ? 276 : 262),
      iy = m[1] * (k % 3 ? 262 : 262)
    const name = ["Materials", "Water", "Energy", "Waste", "People", "Ownership"][k],
      on = S.areas.includes(a)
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
      wanted().length
        ? wanted()
            .map((a) => AREAS.find((x) => x[0] === a)[1])
            .join(", ")
        : "Nothing picked yet, so everything shows"
    }</b><br>${picked.size ? "Darker pieces have more products behind them. " : ""}Striped pieces have no data yet.`
    return
  }
  const [s, a] = c.split("-"),
    n = P.filter((p) => (p.g2[c] || 0) >= S.proof).length
  el.innerHTML = `<b>${STAGES.find((x) => x[0] === s)[1]}, ${AREAS.find((x) => x[0] === a)[1].toLowerCase()}</b><br>${n ? n.toLocaleString() + " products have something here" : S.proof > 1 ? "No data with this much proof yet" : "No data yet"}`
}
function toggleArea(a) {
  S.areas = S.areas.includes(a) ? S.areas.filter((x) => x !== a) : [...S.areas, a]
  S.cells = null
  S.on = true
  draw()
}
function toggleCell(c) {
  const cs = cells()
  cs.has(c) ? cs.delete(c) : cs.add(c)
  S.cells = [...cs]
  S.areas = uniq(S.cells.map((x) => x.split("-")[1]))
  S.on = true
  draw()
}

// ---- quiz
const pill = (on, d, h) => `<button type="button" aria-pressed="${on}" ${d}>${h}</button>`
const swatch = (s) =>
  s
    ? `<div class="sw" aria-hidden="true">${SEASON[s].map((h) => `<i style="background:${h}"></i>`).join("")}</div>`
    : ""
const opts = (a, v, none) =>
  `<option value="">${none}</option>` + a.map((x) => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("")
function drawQuiz() {
  const steps = [
    () =>
      `<legend>What do you care about most?</legend><p class="mu">Pick as many as you like.</p><div class="pills">${AREAS.map(([a, n]) => pill(S.areas.includes(a), `data-a="${a}"`, ICON[a] + esc(n))).join("")}</div>`,
    () =>
      `<legend>Which parts of a product’s life matter?</legend><p class="mu">All six are on to start.</p><div class="pills">${STAGES.map(([s, n]) => pill(S.stages.includes(s), `data-s="${s}"`, (ICON[s] || "") + esc(n))).join("")}</div>`,
    () =>
      `<legend>How much proof do you want?</legend><div class="pills col">${[3, 2, 1].map((l) => pill(S.proof === l, `data-l="${l}"`, mark(l) + `<span>${["", "Brand’s word is OK", "At least checked by the label", "Audited only"][l]}<span>${LEVEL[l][1]}</span></span>`)).join("")}</div>`,
    () =>
      `<legend>Anything it must be?</legend><p class="mu">Most of these are the brand’s own word. The filters show what has been checked.</p><div class="pills">${QUIZ_GOALS.map((g) => pill(S.goals.includes(g), `data-m="${g}"`, esc(GOAL[g].n))).join("")}</div>`,
    () =>
      `<legend>Your colors and fabrics</legend><div class="cols">${Object.keys(COLORS)
        .map(
          (c) =>
            `<button type="button" data-col="${c}" aria-pressed="${S.colors.includes(c)}"><i style="background:${COLORS[c][0]}"></i>${c}</button>`,
        )
        .join(
          "",
        )}</div><label class="f">Or my color season<select id="qs">${opts(Object.keys(SEASON), S.season, "Any season")}</select></label>${swatch(S.season)}<label class="f">Only made of<select id="qo">${opts(uniq(P.map((p) => p.o).filter(Boolean)).sort(), S.only, "Any material")}</select></label>`,
  ]
  $("#quiz").innerHTML =
    `<div class="dots">${steps.map((_, i) => `<button type="button" class="${i <= S.step ? "on" : ""}" data-step="${i}" aria-label="Question ${i + 1}"><i></i></button>`).join("")}</div><fieldset>${steps[S.step]()}</fieldset><div class="nav">${S.step ? '<button type="button" class="sec" data-step="' + (S.step - 1) + '">Back</button>' : '<button type="button" class="sec" data-reset>Start over</button>'}${S.step < 4 ? `<button type="button" class="pri" data-step="${S.step + 1}">Next</button>` : `<button type="button" class="pri" data-go>See ${list.length.toLocaleString()} products</button>`}</div>`
}

// ---- sidebar
let openS = new Set([
  "People and animals",
  "The company behind it",
  "Color",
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
function drawSide() {
  // Everything below looks at the chosen category only, so filters with nothing behind them there stay hidden.
  const inCat = S.cat ? P.filter((p) => p.c === S.cat) : P
  const has = (f) => inCat.some(f)
  const cb = P.filter((p) => test(p, "colors")),
    lb = P.filter((p) => test(p, "labels")),
    base = P.filter((p) => test(p, "goals")),
    others = (p, k) => S.goals.every((g) => g === k || (p.gl[g] || 0) >= Math.max(1, S.lv)),
    grp = (n, b) =>
      `<details data-g="${n}"${openS.has(n) ? " open" : ""}><summary>${n}</summary><div>${b}</div></details>`
  // One row per goal, with a mark for each kind of proof we have for it.
  const goal = (g) => {
    const on = S.goals.includes(g.k)
    if (!on && !has((p) => p.gl[g.k])) return ""
    const n = base.filter((p) => (p.gl[g.k] || 0) >= Math.max(1, S.lv) && others(p, g.k)).length
    return `<div class="ck${n ? "" : " z"}"><label><input type="checkbox" data-goal-on="${g.k}" id="g-${g.k}"${on ? " checked" : ""}><span>${esc(g.n)}</span></label>${LV[g.k].map((l) => why(l, g.k)).join("")}<em>${n.toLocaleString()}</em></div>`
  }
  const top = (f, n) => {
    const c = {}
    inCat.forEach((p) => f(p) && (c[f(p)] = (c[f(p)] || 0) + 1))
    return Object.keys(c)
      .sort((a, b) => c[b] - c[a])
      .slice(0, n)
  }
  const box = (attr, id, on, name, n) =>
    `<label class="ck${n ? "" : " z"}"><input type="checkbox" ${attr} id="${esc(id)}"${on ? " checked" : ""}><span>${esc(name)}</span><em>${n.toLocaleString()}</em></label>`
  const when = (ok, make) => (ok ? make() : "")
  const facet = ({ k, n: name, cats }) => {
    const on = S.facets[k] || []
    if (cats && !cats.includes(S.cat) && !on.length) return ""
    const all = new Map()
    for (const p of inCat) for (const v of p.f[k] || []) all.set(v, (all.get(v) || 0) + 1)
    if (!on.length && (all.size < 2 || [...all.values()].reduce((a, b) => a + b, 0) < 5)) return ""
    const pool = P.filter((p) => p.f[k] && test(p, "facet:" + k)),
      at = (v) => SIZE_ORDER.indexOf(v)
    const values = [...all]
      .sort((a, b) => (at(a[0]) >= 0 && at(b[0]) >= 0 ? at(a[0]) - at(b[0]) : b[1] - a[1]))
      .slice(0, 24)
    return grp(
      name,
      values
        .map(([v]) =>
          box(
            `data-facet="${k}" value="${esc(v)}"`,
            `f-${k}-${v}`,
            on.includes(v),
            v,
            pool.filter((p) => p.f[k].includes(v)).length,
          ),
        )
        .join(""),
    )
  }
  const dims = ["width", "depth", "height"].filter((k) => S.cat && has((p) => p.f[k]))
  const forCategory = !S.cat
    ? '<p class="mu sm hint">Pick a category to see its own filters, such as sizes, scents or skin type.</p>'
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
  const shopPool = P.filter((p) => test(p, "shops"))
  const types = S.cat ? top((p) => p.t, 60) : []
  $("#side").innerHTML =
    `<div class="my"><label class="ck"><input type="checkbox" id="on"${S.on ? " checked" : ""}><b>Filter by my values</b></label><label class="ck"><input type="checkbox" id="all"${S.all ? " checked" : ""}>Must match every value</label><label class="ck"><input type="checkbox" id="fav"${S.fav ? " checked" : ""}>Only my favorites</label></div>
 <label class="f">Search<input type="text" id="q" value="${esc(S.q)}" placeholder="toothbrush, towel, brand"></label>` +
    `<label class="f">Category<select id="cat">${opts(allCats, S.cat, "All categories")}</select></label>` +
    (types.length > 1
      ? `<label class="f">Kind of product<select id="type">${opts(types, S.type, "All kinds")}</select></label>`
      : "") +
    forCategory +
    (P.some((p) => p.y)
      ? `<label class="ck"><input type="checkbox" id="fresh"${S.fresh ? " checked" : ""}>Only brands launched in the last two years</label>`
      : "") +
    `<div class="pf"><div class="ck"><label><input type="checkbox" id="aud"${S.lv === 3 ? " checked" : ""}><b>Audited only</b></label>${why(3)}</div><label class="ck"><input type="checkbox" id="co"${S.co ? " checked" : ""}>Count the company’s certificates too</label></div>` +
    GOALS.map(([n, g]) => [n, g.map(goal).join("")])
      .map(([n, rows]) => rows && grp(n, rows))
      .join("") +
    '<a class="sm" href="#labels">What the marks mean</a>' +
    grp(
      "Where to buy",
      Object.keys(SHOPS)
        .filter((k) => S.shops.includes(k) || has((p) => p.sh.includes(k)))
        .map((k) =>
          box(
            `data-shop="${k}"`,
            "w-" + k,
            S.shops.includes(k),
            SHOPS[k],
            shopPool.filter((p) => p.sh.includes(k)).length,
          ),
        )
        .join("") || '<p class="mu sm">We don’t have store links here yet.</p>',
    ) +
    when(S.min !== "" || S.max !== "" || has((p) => p.p != null), () =>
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
    when(S.rate || has((p) => p.r), () =>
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
    when(S.colors.length || S.season || has((p) => p.k), () =>
      grp(
        "Color",
        `<div class="cols">${Object.keys(COLORS)
          .map((c) => {
            const n = cb.filter((p) => p.cn.includes(c)).length
            return `<button type="button" data-col="${c}" id="c-${c}" aria-pressed="${S.colors.includes(c)}"${n ? "" : ' class="z"'}><i style="background:${COLORS[c][0]}"></i>${c}<em>${n}</em></button>`
          })
          .join(
            "",
          )}</div><label class="f">Or my color season<select id="season">${opts(Object.keys(SEASON), S.season, "Any season")}</select></label>${swatch(S.season)}`,
      ),
    ) +
    when(S.only || has((p) => p.o), () =>
      grp(
        "Material",
        `<label class="f">Only made of<select id="only">${opts(uniq(inCat.map((p) => p.o).filter(Boolean)).sort(), S.only, "Any material")}</select></label>`,
      ),
    ) +
    when(S.made || has((p) => p.w), () =>
      grp(
        "Made in",
        `<select id="made" aria-label="Made in">${opts(
          top((p) => p.w, 20),
          S.made,
          "Anywhere",
        )}</select>`,
      ),
    ) +
    when(S.avoid || has((p) => p.i), () =>
      grp(
        "Ingredients to avoid",
        `<input type="text" id="avoid" value="${esc(S.avoid)}" placeholder="coconut, limonene" aria-label="Ingredients to avoid">`,
      ),
    ) +
    grp(
      "Brand",
      `<select id="brand" aria-label="Brand">${opts(
        top((p) => p.b, 1e4).sort((a, b) => a.localeCompare(b)),
        S.brand,
        "All brands",
      )}</select>`,
    ) +
    grp(
      "Certificates by name",
      CERTS.filter((k) => S.labels.includes(k) || has((p) => p.e.includes(k)))
        .map((k) => {
          const n = lb.filter((p) => p.e.includes(k)).length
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
  `<button type="button" class="fav" data-fav="${p.id}" aria-pressed="${favs.has(p.id)}" aria-label="Save ${esc(p.n)} to favorites"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2z"/></svg></button>`
function showFavs() {
  $("#favn").textContent = favs.size
  document.querySelectorAll("[data-fav]").forEach((b) => b.setAttribute("aria-pressed", favs.has(b.dataset.fav)))
}
function toggleFav(id) {
  const added_at = new Date().toISOString()
  FAVORITES.created_at ||= added_at
  if (favs.delete(id)) FAVORITES.items = FAVORITES.items.filter((i) => i.product_id !== id)
  else {
    favs.add(id)
    FAVORITES.items.push({ product_id: id, added_at })
  }
  try {
    localStorage.setItem(FAV, JSON.stringify(FAVORITES))
  } catch (e) {}
  showFavs()
  if (S.fav && !product) draw()
}

// ---- photos
const okImg = (u) => /^https:\/\//.test(u || "") || /^\/photo\/\d+$/.test(u || "")
const small = (u, w) => {
  try {
    const x = new URL(u)
    if (x.hostname === "cdn.shopify.com") x.searchParams.set("width", w)
    return x.href
  } catch (e) {
    return u
  }
}
const photo = (u, n, w) =>
  `<div class="pic" data-n="${esc(n)}">${okImg(u) ? `<img src="${esc(small(u, w))}" alt="" loading="lazy">` : `<span>${esc(n)}</span>`}</div>`
// A photo that fails to load is replaced by the product's name.
document.addEventListener(
  "error",
  (e) => {
    const t = e.target
    if (t.tagName === "IMG") {
      const s = document.createElement("span")
      s.textContent = t.parentNode.dataset.n
      t.parentNode.replaceChildren(s)
    }
  },
  true,
)
// The hexagon as a small icon: the best proof we have for each of the six areas, over all stages.
const badge = (p) =>
  wheel(Object.fromEntries(AREAS.map(([a]) => ["x-" + a, Math.max(...STAGES.map(([s]) => p.g2[cell(s, a)] || 0))])), [
    "x",
  ])
const card = (p) =>
  `<div class="p"><a href="#p=${p.id}">${photo(p.im, p.n, 500)}<small class="mu">${esc(p.b)}</small><b>${esc(p.n)}</b>${S.on && areas.length ? `<span class="m">${p.hs.size} of ${areas.length} values</span>` : ""}${
    p.k
      ? `<span class="dotz" aria-label="Colors: ${esc(p.k.map((k) => k[0]).join(", "))}">${p.k
          .slice(0, 7)
          .map((k) => `<i style="background:${k[1]}"></i>`)
          .join("")}</span>`
      : ""
  }<span class="r"><span>${esc(money(p))}</span>${p.r ? `<span>★ ${p.r[0]} <span class="mu">(${p.r[1].toLocaleString()})</span></span>` : ""}</span></a>${heart(p)}<button type="button" class="hex" data-quick="${p.id}" aria-label="Quick info: ${esc(p.n)}" title="Quick info">${badge(p)}</button></div>`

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
  // keep one brand from filling the first page
  if (f === "match") {
    const seen = {}
    list = list
      .map((p, i) => [p, sc.get(p) - (seen[p.b] = (seen[p.b] || 0) + 1) * 1.1])
      .sort((a, b) => b[1] - a[1])
      .map((x) => x[0])
  }
  const w = wanted()
  $("#cnt").textContent = list.length.toLocaleString() + (list.length === 1 ? " product" : " products")
  $("#grid").innerHTML =
    list.slice(0, shown).map(card).join("") ||
    `<p>${S.fav && !favs.size ? "No favorites yet. Tap the heart on a product to save it here." : "Nothing matches all of that. Take off a filter above, or accept a lower level of proof."}</p>`
  $("#more").hidden = list.length <= shown
  const u = []
  for (const [k, t] of [
    ["season", "color"],
    ["colors", "color"],
    ["only", "material"],
    ["avoid", "ingredient list"],
  ])
    if (S[k].length && !(k === "colors" && S.season)) {
      const n = count((p) => test(p, t === "color" ? "color" : k)) - list.length
      if (n > 0)
        u.push(
          `${n.toLocaleString()} more fit your other filters but don’t list ${t === "ingredient list" ? "an " + t : "a " + t} we can read.`,
        )
    }
  if (Object.keys(S.facets).length + Object.keys(S.dims).length) {
    const n = count((p) => test(p, "facet")) - list.length
    if (n > 0)
      u.push(
        `${n.toLocaleString()} more fit your other filters but don’t state ${[...Object.keys(S.facets).map((k) => FACET[k].n.toLowerCase()), ...Object.keys(S.dims)].join(" or ")}.`,
      )
  }
  if (S.on && areas.length) {
    S.on = false
    const n = count((p) => !p.ev.length && test(p))
    S.on = true
    if (n)
      u.push(
        `${n.toLocaleString()} more fit your other filters, but we don’t know enough about them yet to match your values. <button type="button" data-off>Show them too</button>`,
      )
  }
  $("#unk").innerHTML = u.length ? `<p class="unk">${u.join("<br>")}</p>` : ""
  const c = []
  const add = (t, k, v) =>
    c.push(
      `<button type="button" class="chip" data-x="${k}" data-v="${esc(v ?? "")}">${esc(t)} <span aria-label="remove">×</span></button>`,
    )
  if (S.fav) add("My favorites", "fav")
  S.goals.forEach((g) => add(GOAL[g].n, "goals", g))
  S.labels.forEach((k) => add(EV[k].t, "labels", k))
  S.colors.forEach((k) => add(k, "colors", k))
  if (S.lv) add(S.co ? "Product or company audited" : "Product audited", "lv")
  if (S.season) add(S.season, "season")
  if (S.only) add("Only " + S.only, "only")
  if (S.cat) add(S.cat, "cat")
  if (S.type) add(S.type, "type")
  for (const k in S.facets) S.facets[k].forEach((v) => add(FACET[k].n + ": " + v, "facet:" + k, v))
  for (const k in S.dims)
    add(`${k[0].toUpperCase() + k.slice(1)} ${S.dims[k][0] || 0} to ${S.dims[k][1] || "any"} in`, "dim:" + k)
  S.shops.forEach((k) => add(SHOPS[k], "shops", k))
  if (S.fresh) add("New brands", "fresh")
  if (S.brand) add(S.brand, "brand")
  if (S.made) add("Made in " + S.made, "made")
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
    `<div class="dh">${photo(p.im, p.n, 250)}<div><span class="mu">${esc(p.b)}</span><h2 id="dt">${esc(p.n)}</h2><b>${esc(money(p))}</b>${p.r ? ` &nbsp; ★ ${p.r[0]} from ${p.r[1].toLocaleString()} reviews` : ""}<p class="acts"><a class="cta" href="#p=${p.id}">See full details</a>${heart(p)}</p></div><button class="x" type="button" data-close aria-label="Close">×</button></div>
 ${timeline(p)}<div class="two"><div><h3>The company</h3>${company(p)}</div><div>${p.k ? "<h3>Colors</h3>" + colorDots(p) : ""}</div></div>`
  const d = $("#dlg")
  if (!d.open) d.showModal()
  d.scrollTop = 0
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S))
  } catch (e) {}
}
function draw(keep) {
  pick()
  if (keep !== "more") shown = 24
  const f = document.activeElement?.id
  drawList()
  drawMap()
  drawQuiz()
  if (keep !== "typing") drawSide()
  if (f) {
    const e = document.getElementById(f)
    if (e && e !== document.activeElement) e.focus({ preventScroll: true })
  }
  save()
}
// Sizes, scents and the rest belong to one category, so they go when it changes.
function clearCategory() {
  S.type = ""
  S.facets = {}
  S.dims = {}
}
function togFacet(k, v) {
  const next = (S.facets[k] || []).includes(v) ? S.facets[k].filter((x) => x !== v) : [...(S.facets[k] || []), v]
  next.length ? (S.facets[k] = next) : delete S.facets[k]
}
const tog = (k, v) => (S[k] = S[k].includes(v) ? S[k].filter((x) => x !== v) : [...S[k], v])

document.addEventListener("click", (e) => {
  const t = e.target.closest(
    "[data-a],[data-c],[data-s],[data-l],[data-m],[data-col],[data-step],[data-go],[data-reset],[data-x],[data-fav],[data-quick],[data-off],[data-close],[data-play]",
  )
  if (!t) return
  const d = t.dataset
  if (d.a) toggleArea(d.a)
  else if (d.c) {
    toggleCell(d.c)
    say(d.c)
  } else if (d.s) {
    tog("stages", d.s)
    S.cells = null
    draw()
  } else if (d.l) {
    S.proof = +d.l
    S.on = true
    draw()
  } else if (d.m) {
    tog("goals", d.m)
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
    S = DEF()
    draw()
  } else if (d.x?.startsWith("facet:")) {
    togFacet(d.x.slice(6), d.v)
    draw()
  } else if (d.x?.startsWith("dim:")) {
    delete S.dims[d.x.slice(4)]
    draw()
  } else if (d.x) {
    if (d.x === "cat") clearCategory()
    Array.isArray(S[d.x]) ? tog(d.x, d.v) : (S[d.x] = DEF()[d.x])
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
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".c")) {
    e.preventDefault()
    const c = e.target.dataset.c
    toggleCell(c)
    say(c)
    document.querySelector(`[data-c="${c}"]`)?.focus()
  }
})
$("#map").addEventListener("pointerover", (e) => {
  const c = e.target.dataset?.c
  if (c) say(c)
})
$("#map").addEventListener("pointerleave", () => say())
document.addEventListener("change", (e) => {
  const t = e.target,
    i = t.id
  if (i === "cat") clearCategory()
  if (t.dataset.facet) togFacet(t.dataset.facet, t.value)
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
  else if (i === "qs") S.season = t.value
  else if (i === "qo") S.only = t.value
  else if (["cat", "type", "cur", "season", "only", "made", "brand", "sort"].includes(i)) S[i] = t.value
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
  let row = used.map((k) => "lab-" + k).find((i) => document.getElementById(i))
  const cert = id.startsWith("cert:") && id.slice(5)
  if (cert && document.getElementById("lab-" + cert)) row = "lab-" + cert
  const text =
    CERT_WHY[cert] ||
    (g
      ? g.w?.[l] ||
        `The brand says “${g.of.map((k) => (EV[k] ? EV[k].t.toLowerCase() : k)).join("” or “")}”, and we haven’t seen outside proof.`
      : LEVEL[l][1] + ".")
  tip.innerHTML = `<b>${LEVEL[l][0]}</b><p>${esc(text)}</p><a href="#labels" data-lab="${row || "lab-lv" + l}">Learn more<span class="vh"> about which labels are actually audited</span></a>`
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
document.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return
  const b = e.target.closest?.(".why")
  if (b) showTip(b)
  else if (e.target.closest?.("#tip")) clearTimeout(tipT)
  else if (tipFor) later()
})
document.addEventListener("focusin", (e) => {
  const b = e.target.closest?.(".why")
  if (b) showTip(b)
  else if (tipFor && !e.target.closest?.("#tip")) hideTip()
})
document.addEventListener("keydown", (e) => {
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
document.addEventListener("click", (e) => {
  const l = e.target.closest("[data-lab]"),
    b = e.target.closest(".why")
  if (l) {
    e.preventDefault()
    const row = document.getElementById(l.dataset.lab)
    hideTip()
    document.querySelectorAll(".lit").forEach((x) => x.classList.remove("lit"))
    row.classList.add("lit")
    row.tabIndex = -1
    row.focus({ preventScroll: true })
    row.scrollIntoView({ block: l.dataset.lab.startsWith("lab-lv") ? "start" : "center" })
  } else if (b) showTip(b)
  else if (tipFor && !e.target.closest("#tip")) hideTip()
})
let tm
document.addEventListener("input", (e) => {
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
  materials: "Materials",
  origin_claim: "Where it’s made",
  place_of_sourcing: "Sourced from",
  packaging_material: "Packaging material",
  packaging: "Packaging",
  packaging_recyclable: "Recyclable packaging",
  packaging_refillable: "Refillable packaging",
  size: "Size",
  color: "Color",
  scent: "Scent",
  flavor: "Flavor",
  dimensions: "Dimensions",
  claims: "Product claims",
  ownership_claim: "Ownership",
  handmade_or_batch: "How it’s made",
  iso_standards: "ISO standards named",
  barcode: "Barcode",
}
const fieldText = (k, v) =>
  k === "origin_claim"
    ? "“" + v + "”"
    : /recyclable|refillable/.test(k)
      ? "Yes, says the brand"
      : Array.isArray(v)
        ? v.join(", ")
        : typeof v === "object"
          ? JSON.stringify(v)
          : v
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
let product = null
async function showProduct(id) {
  const v = byId.get(id)
  if (!v) throw new Error("That product isn’t in the catalog")
  const r = await fetch("/api/product?id=" + encodeURIComponent(id))
  if (!r.ok) throw new Error("The preview server answered " + r.status)
  const p = await r.json()
  if (product !== id) return
  const keys = Object.keys(FIELDS).filter((k) => p.details[k] != null && String(p.details[k]).length),
    certs = [...p.productCertifications, ...p.certifications],
    maybe = p.possibleMatches || []
  $("#product").innerHTML =
    `<div class="in"><a class="back" href="#shop">Back to products</a><div class="det"><div>${photo(p.images[0], p.name, 900)}<div class="thumbs">${p.images
      .slice(1, 5)
      .map((i) => photo(i, p.name, 250))
      .join("")}</div></div>
 <div><span class="mu">${esc(p.brand)}${p.soldBy ? `, sold by ${esc(p.soldBy)}` : ""}</span><h1 tabindex="-1">${esc(p.name)}</h1><p class="price">${esc(money(v))}</p><p class="sub">${p.date && p.price != null ? `Price checked on ${esc(new Date(p.date).toLocaleDateString("en-US", { dateStyle: "long" }))}.` : ""}${v.r ? ` Rated ${v.r[0]} out of 5 from ${v.r[1].toLocaleString()} customer ratings.` : ""}${p.available === false ? " Out of stock when checked." : ""}</p>
 <p class="acts">${(p.shops || []).map(buy).join("")}${heart(v)}</p>${colorDots(v)}
 <h2>The company</h2>${company(v)}</div></div></div>
 <div class="in">${timeline(v)}</div>
 <div class="in two"><div><h2>Certificates</h2>${certs.map(cert).join("") || '<p class="sub">We haven’t matched this product or brand to a certification list yet.</p>'}${maybe.length ? `<h2>Possible certifications, not confirmed</h2><p class="sub">These matched on part of a name, so check before you rely on them.</p>${maybe.map((c) => `<p>${esc(c.certification)}, certifier: ${esc(c.certifier)}. ${c.close_name ? `The certifier lists “${esc(c.certified_product)}”, which may not be this exact product.` : "Matched by brand name only, so this could be a different company."}${c.private_only ? " Only you can see this one." : ""}${isLink(c.evidence_link) ? ` <a href="${esc(c.evidence_link)}" target="_blank" rel="noopener noreferrer">Check the listing</a>` : ""}</p>`).join("")}` : ""}${vague(v)}</div>
 <div><h2>What the listing says</h2>${keys.length ? `<p class="sub">These statements come from the brand or seller. MOMM has not verified them.</p><dl>${keys.map((k) => `<dt>${FIELDS[k]}</dt><dd>${esc(fieldText(k, p.details[k]))}</dd>`).join("")}</dl>` : '<p class="sub">Details such as ingredients and origin haven’t been collected for this product yet.</p>'}</div></div>`
  scrollTo({ top: 0, behavior: "instant" })
  $("#product h1").focus({ preventScroll: true })
}
let shopY = 0
function route() {
  const id = /^#p=([0-9a-f]+)$/.exec(location.hash)?.[1],
    was = product
  if (id && !was) shopY = scrollY
  product = id || null
  $("#finder").hidden = !!id
  $("#product").hidden = !id
  if (id) {
    $("#product").innerHTML = '<div class="in"><p class="doc">Loading product</p></div>'
    return showProduct(id).catch(fail)
  }
  if (was) {
    if (S.fav) draw()
    const to = location.hash.slice(1)
    if (to === "shop" || !to) scrollTo({ top: shopY, behavior: "instant" })
    else document.getElementById(to)?.scrollIntoView()
  }
}
const fail = (x) => {
  $("#finder").hidden = true
  $("#product").hidden = false
  $("#product").innerHTML =
    `<div class="in"><div class="doc"><h1>The preview couldn’t load</h1><p>${esc(x.message)}. Check that the preview is still running in Terminal, then reload this page.</p></div></div>`
}
$("#favl").addEventListener("click", (e) => {
  e.preventDefault()
  S.fav = !0
  S.on = false
  if (product) location.hash = "shop"
  draw()
  shopY = 0
  setTimeout(() => $("#shop").scrollIntoView(), 50)
})

let byId = new Map()
pick()
drawMap()
drawQuiz()
showFavs()
fetch("/api/products")
  .then((r) => {
    if (!r.ok) throw new Error("The preview server answered " + r.status)
    return r.json()
  })
  .then((j) => {
    P = j.map(prep)
    allCats = uniq(P.map((p) => p.c)).sort((a, b) => (a === "Other") - (b === "Other") || a.localeCompare(b))
    byId = new Map(P.map((p) => [p.id, p]))
    LV = Object.fromEntries(
      Object.keys(GOAL).map((g) => [
        g,
        [3, 2, 1].filter((l) => P.some((p) => p.ev.some((e) => e.lv === l && GOAL[g].of.includes(e.k)))),
      ]),
    )
    document.querySelectorAll("#labels [data-n]").forEach((s) => {
      const n = count((p) => p.e.includes(s.dataset.n))
      s.textContent = n
        ? n.toLocaleString() + (EV[s.dataset.n].scope ? " products from these companies" : " products")
        : ""
    })
    $("#sort").value = S.sort
    draw()
    addEventListener("hashchange", route)
    route()
  })
  .catch(fail)
