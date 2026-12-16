# Free

Scoheart/ai-registry owns public model, MCP and agent offers. Write those records only in Registry under `data/{models,mcps,agents}/offers/<id>.json` and run its offer build. Free verifies and consumes the three generated snapshots. Treat Free's `data/provider/` and `data/agent/` as generated GitHub Pages output. Never use these mirrors as source or edit them by hand. Compute and VPS records remain local under `data/{compute,vps}/items/`. Leave the separate paid-provider ledger out of site builds.

Run `npm ci`, `npm run build`, and `npm test` before delivering changes. The build refreshes the generated indexes used by the tests. `./build-site.sh` updates the static files served by GitHub Pages. Keep credentials and private paths out of published activity records and browser bundles.
