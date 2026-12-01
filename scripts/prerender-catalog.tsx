import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { CatalogPage, type CatalogSnapshot } from "../web/src/catalog/page";
import type { CatalogDirectory } from "../web/src/catalog/model";
import type { Offer } from "../web/src/catalog/offers";
import { catalogPages } from "../web/src/routes";
import { SiteApp } from "../web/src/site/app";

export async function prerenderCatalog(root: string, output: string, now: number) {
  await Promise.all(catalogPages.map(async (page) => {
    const data = join(root, "data", page);
    const directory = JSON.parse(await readFile(join(data, "directory.json"), "utf8")) as CatalogDirectory;
    const firstPage = directory.pages ? JSON.parse(await readFile(join(data, "pages", "0.json"), "utf8")) as Offer[] : [];
    const snapshot: CatalogSnapshot = { directory, firstPage, now };
    const markup = renderToString(<SiteApp initialPage={page} initialContent={<CatalogPage key={page} page={page} {...snapshot} />} />);
    const json = JSON.stringify(snapshot).replace(/</g, "\\u003c");
    const file = join(output, page, "index.html");
    const html = await readFile(file, "utf8");
    const placeholder = '<div id="root"></div>';
    if (!html.includes(placeholder)) throw new Error("Could not find the root element in " + file);
    await writeFile(file, html.replace(placeholder, () =>
      '<div id="root">' + markup + '</div>\n<script id="catalog-snapshot" type="application/json">' + json + '</script>'));
  }));
}
