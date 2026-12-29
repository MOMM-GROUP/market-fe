const PAGES = ["/products", "/favorites", "/labels", "/shopping-profile"]

export const isShopPage = (path: string) => PAGES.includes(path) || path.startsWith("/products/")
