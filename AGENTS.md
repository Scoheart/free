# Free

Activity details under `data/<topic>/items/` are the source of truth. Generate website indexes and published pages through the existing build commands.

Run `npm ci`, `npm run build`, and `npm test` before delivering changes. The build refreshes the generated indexes used by the tests. `./build-site.sh` updates the static files served by GitHub Pages. Keep credentials and private paths out of published activity records and browser bundles.
