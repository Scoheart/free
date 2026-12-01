import { loadDirectory, loadOfferPage, loadPlatformOffers, loadVpsDirectory, loadVpsPlatform, loadVpsSections } from "../feeds";
import { parseRouteHash, type CatalogPage, type Section } from "../routes";

export async function loadScreen(page: Section, hash: string) {
  if (page === "vps") {
    const [{ VpsPage, loadVpsView }, directory] = await Promise.all([
      import("../vps/page"),
      loadVpsDirectory(),
    ]);
    const initial = await loadVpsView(directory, hash, loadVpsSections, loadVpsPlatform);
    return <VpsPage key={page} directory={directory} initial={initial} loadSections={loadVpsSections} loadPlatform={loadVpsPlatform} />;
  }
  return loadCatalogScreen(page, hash);
}

async function loadCatalogScreen(page: CatalogPage, hash: string) {
  const [{ CatalogPage }, directory] = await Promise.all([import("../catalog/page"), loadDirectory(page)]);
  const route = parseRouteHash(hash);
  const selected = (!route.page || route.page === page) && directory.platforms.some(({ slug }) => slug === route.slug);
  if (selected) {
    const offers = await loadPlatformOffers(page, route.slug);
    return <CatalogPage key={page} page={page} now={Date.now()} directory={directory}
      initialPlatform={{ slug: route.slug, offers }} prerendered={false} />;
  }
  const firstPage = directory.pages > 0 ? await loadOfferPage(page, 0) : [];
  return <CatalogPage key={page} page={page} now={Date.now()} directory={directory} firstPage={firstPage} prerendered={false} />;
}
