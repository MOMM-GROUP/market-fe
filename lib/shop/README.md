# The shop

One script draws the products, favorites, labels and shopping profile pages inside the site's header and footer.

- `app.js`: quiz, values map, filters, product list, product page. `route()` runs each time the address changes.
- `rules.js`: filter names, label levels, categories. Edit this to change what a filter is called or counts.
- `page.js` and `shop.css`: its markup and styles, kept inside `.shopapp`.
- `components/shop.tsx`: puts it on the page. `app/(shop)/` holds the addresses, titles and descriptions.

It reads product files from `public/catalog/`, which are never committed because this repository is public. Write them before `next build`:

```
cd local-preview
node build-catalog.mjs --out ../public/catalog            # approved products only
node build-catalog.mjs --out ../public/catalog --private  # everything, for a copy behind a sign-in
```

`local-preview/public/` holds the earlier copy of `app.js`, `rules.js` and `icons.js`. Changes don't carry over by themselves.
