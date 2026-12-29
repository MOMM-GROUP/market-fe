# Local catalog preview

A private preview of the MOMM catalog that runs only on your own computer. It has no checkout, sign-in or made-up ratings, and it never writes to the database.

## Start

```
cd local-preview
npm install   # first time only
npm start
```

Or double-click `start-preview.command` in Finder, which also opens the page.

Open http://localhost:4321. Press Control+C in the same Terminal window to stop. Restart to load newer data.

## Where the data comes from

1. **Supabase**, when `~/.momm-preview/preview.env` contains `MOMM_PREVIEW_DATABASE_URL`. It must use the read-only `preview_reader` login; any other login is refused.
2. **Export files** in `~/src/moralAuthority/catalog-collector/output/for_supabase`, when there is no login or `MOMM_PREVIEW_SOURCE=files` is set. Certifications are not in these files, so none are shown.

`MOMM_EXTRA_BATCHES=12,13` adds batches from the export files that aren't in Supabase yet.

Sustaimarket photos come from the saved photo folder when available. Other photos load from the web addresses in the catalog.

The connection to Supabase is encrypted. To also check the server's certificate, download it from the Supabase dashboard and set `MOMM_PREVIEW_CA_FILE` to its path.

## Secondhand page

`/secondhand` searches every connected site at once and leaves out the brands and fabrics the shopper never wants. Listings are fetched when someone searches and are never saved to Supabase.

- **eBay**: put `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET` in `~/.momm-preview/preview.env`, plus `EBAY_CAMPAIGN_ID` once there is a Partner Network campaign. Real listings need eBay's approval. `EBAY_SANDBOX=1` uses eBay's test listings.
- **Other sites**: save the product feed a site gives its affiliates as a `.csv` or tab-separated `.tsv` file in `~/.momm-preview/secondhand-feeds`, named after the site, such as `Vestiaire_Collective.csv`. Column names are matched in `secondhand.mjs`.
- Only official connections and feeds belong here. Don't add scrapers.
- `public/fabrics.js` holds the fabric names and the rules for leaving a listing out.

## Values map, quiz and filters

- `public/rules.js`: which certificate or claim counts for which filter and map piece, how well each label is checked, and which filters show in which category.
- `VALUES` in the same file: what the quiz asks people to rank, and where each answer goes on the map. Products are sorted so that a higher value always beats any number of lower ones.
- Profile rules apply one filter in one category, such as no gluten in food.
- `values.mjs` and `facets.mjs`: which of those each product has, read from its collected details and, for things like scent or pack size, its name.
- `filter_group` from the collected details decides the category, except where the finer categories in `data.mjs` already fit in that group.
- Sizes come from `sizes_available` when it is there, so the size filter means in stock.
- A company's certificate never counts as the product's. A certificate for one named product only shows on that product.
- Favorites, profile rules and quiz answers are saved in the browser on this computer, nowhere else.

## Files for the public site

`node build-catalog.mjs --out ../public/catalog` writes the catalog as plain files, so the public site needs no database login:

- `list/<category>.json`: one short record per product in that category, for the shop page and its filters. Stored as one column per field to keep it small. A category with more than 3,000 products comes in `parts` (`<category>.json`, `<category>-2.json` and so on), best products first, so the page can start with the first one.
- `p/<first 3 characters of the id>.json`: the full products whose ids start that way.
- `info.json`: when it was built, how many products, whether it is private, and the categories with their file names, counts and number of parts.

Only products with `show_on_site` set to true are written. If the database view doesn't have that column, nothing is written. `--private` includes unapproved products, for a copy behind a sign-in. `--photos <folder>` copies the saved Sustaimarket photos into `photo/`, named by product id. If they will be hosted elsewhere, add `--photo-url <address>` and upload that folder there. The certificate lists visitors may see are named in `SHOWN` at the top of the script. Git ignores `public/catalog`.

This repository is public, so never commit catalog data or logins here.
