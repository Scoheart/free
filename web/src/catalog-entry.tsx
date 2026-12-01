import { createRoot, hydrateRoot } from "react-dom/client";
import { CatalogPage, type CatalogSnapshot } from "./catalog/page";
import { loadDirectory, loadPlatformOffers } from "./feeds";
import { parseRouteHash, sectionUrl, type CatalogPage as Section } from "./routes";
import { LoadingPage } from "./shared/loading-page";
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

async function mount(node: HTMLElement, page: Section) {
  const route = parseRouteHash(window.location.hash);
  if (route.page === "vps") {
    window.location.replace(sectionUrl("vps", route.slug, page));
    return;
  }
  const snapshot = readSnapshot();
  if (snapshot) {
    if ((!route.page || route.page === page) && snapshot.directory.platforms.some(({ slug }) => slug === route.slug)) {
      void loadPlatformOffers(page, route.slug).catch(() => {});
    }
    hydrateRoot(node, <CatalogPage page={page} {...snapshot} />);
    return;
  }

  const root = createRoot(node);
  root.render(<LoadingPage page={page} />);
  try {
    const directory = await loadDirectory(page);
    root.render(<CatalogPage page={page} now={Date.now()} directory={directory} />);
  } catch {
    root.render(<LoadingPage page={page} failed />);
  }
}

const node = document.getElementById("root");
const page = document.body.dataset.page;
if (node && (page === "provider" || page === "agent" || page === "compute")) void mount(node, page);
