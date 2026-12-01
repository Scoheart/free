// Resolve list-only fields with the same functions the page uses.
// The detail file keeps the original offer unchanged.
import { readFileSync, writeFileSync } from "node:fs";
import { categoryOf, goUrl, platformOf } from "../web/src/catalog/platforms";
import { itemUrl, type Offer } from "../web/src/catalog/offers";

const items = JSON.parse(readFileSync(process.argv[2], "utf8")) as Offer[];
const rows = items.map((item) => {
  const direct = itemUrl(item);
  const go = goUrl(item);
  const row: { id?: string; platform: string; category: "agents" | "providers" | "compute"; go?: string } = {
    id: item.id,
    platform: platformOf(item),
    category: categoryOf(item),
  };
  if (go && go !== direct) row.go = go;
  return row;
});

writeFileSync(process.argv[3], JSON.stringify(rows));
