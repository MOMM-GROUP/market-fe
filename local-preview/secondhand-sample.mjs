// Made-up listings for trying the filters before a real site is connected.
import { listing } from "./secondhand.mjs"

const A = "Sample shop A", B = "Sample shop B"
const items = [
  [A, "Linen midi dress in Sage Green", "Northgale", 38, "Linen", "8", "Green"],
  [B, "Floral wrap dress", "QuickTrend", 9, "Polyester, Spandex", "M", "Pink"],
  [A, "Cotton denim jacket", "Harrow Lane", 45, "Cotton", "L", "Blue"],
  [B, "Cable knit sweater", "Petal & Pine", 52, "Wool", "M", "Cream"],
  [A, "Satin slip skirt", "QuickTrend", 14, "Polyester", "S", "Black"],
  [B, "Silk blouse", "Maison Orrel", 64, "Silk", "6", "Dusty rose"],
  [A, "Cotton blend tee", "Harrow Lane", 12, "", "M", "White"],
  [B, "Vintage trench coat", "", 80, "", "10", "Tan"],
  [A, "Vegan leather moto jacket", "QuickTrend", 30, "", "M", "Black"],
  [B, "Wide leg trousers", "Northgale", 41, "Linen, Rayon", "8", "Brown"],
  [A, "Cashmere cardigan", "Maison Orrel", 95, "Cashmere", "S", "Grey"],
  [B, "Fleece pullover", "Tern Outdoor", 28, "Recycled polyester", "L", "Teal"],
].map(([site, title, brand, price, material, size, color]) => listing({ site, title, brand, price, material, size, color, condition: "Pre-owned" }))

export const SAMPLE = { sample: true, sites: [A, B].map((site) => ({ site, count: items.filter((i) => i.site === site).length, failed: false })), items }
