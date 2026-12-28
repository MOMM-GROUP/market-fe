import { readFile } from "node:fs/promises"
import path from "node:path"

// Written by local-preview/build-catalog.mjs before the site is built. Never committed.
const FOLDER = path.join(process.cwd(), "public", "catalog")

export type CatalogInfo = { built: string; products: number; private: boolean }
export type CatalogProduct = {
  id: string
  name: string
  brand: string | null
  soldBy: string | null
  images: string[]
}

async function read<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(FOLDER, file), "utf8"))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null
    throw e
  }
}

export const catalogInfo = () => read<CatalogInfo>("info.json")

export async function catalogProduct(id: string) {
  if (!/^[0-9a-f]{4,64}$/.test(id)) return null
  const group = await read<Record<string, CatalogProduct>>(`p/${id.slice(0, 3)}.json`)
  return group?.[id] ?? null
}
