import { createRoot, hydrateRoot } from "react-dom/client";
import { CatalogPage, type CatalogSnapshot } from "./catalog/page";
import { loadPlatformOffers, seedCatalog } from "./feeds";
import { parseRouteHash, sectionUrl, type CatalogPage as Section } from "./routes";
import { SiteApp } from "./site/app";
import "./shared/site.css";

function readSnapshot(): CatalogSnapshot | undefined {
  const text = document.getElementById("catalog-snapshot")?.textContent;
  if (!text) return;
  try {
    const data = JSON.parse(text) as CatalogSnapshot;
    if (Array.isArray(data.directory?.platforms) && Array.isArray(data.firstPage) && Number.isFinite(data.now)) return data;
  } catch {
    // Use the same feeds as the unprerendered development page.
  }
}

function mount(node: HTMLElement, page: Section) {
  const route = parseRouteHash(window.location.hash);
  if (route.page === "vps") {
    window.location.replace(sectionUrl("vps", route.slug, page));
    return;
  }
  const snapshot = readSnapshot();
  if (!snapshot) {
    createRoot(node).render(<SiteApp initialPage={page} />);
    return;
  }

  seedCatalog(page, snapshot.directory, snapshot.firstPage);
  if ((!route.page || route.page === page) && snapshot.directory.platforms.some(({ slug }) => slug === route.slug)) {
    void loadPlatformOffers(page, route.slug).catch(() => {});
  }
  hydrateRoot(node, <SiteApp initialPage={page} initialContent={<CatalogPage key={page} page={page} {...snapshot} />} />);
}

const node = document.getElementById("root");
const page = document.body.dataset.page;
if (node && (page === "provider" || page === "agent" || page === "compute")) mount(node, page);
