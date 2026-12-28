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

Sustaimarket photos come from the saved photo folder when available. Other photos load from the web addresses in the catalog.

The connection to Supabase is encrypted. To also check the server's certificate, download it from the Supabase dashboard and set `MOMM_PREVIEW_CA_FILE` to its path.

This repository is public, so never commit catalog data or logins here.
