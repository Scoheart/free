import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { loadDirectory } from "../feeds";
import { catalogPages, parseRouteHash, routeOnPage, sectionFromPath, sectionUrl, type CatalogPage } from "../routes";
import type { CatalogDirectory } from "./model";
import { SiteNavigationContext } from "../site/navigation";

function writeHash(slug: string, push: boolean) {
  const hash = slug ? "#" + encodeURIComponent(slug) : "";
  if (window.location.hash === hash) return;
  const url = window.location.pathname + window.location.search + hash;
  if (push) window.history.pushState({ slug }, "", url);
  else window.history.replaceState({ slug }, "", url);
}

export function useCatalogRoute(page: CatalogPage, directory: CatalogDirectory, initialSlug = "") {
  const [slug, setSlug] = useState(initialSlug);
  const navigate = useContext(SiteNavigationContext)?.navigate;
  const [pending, setPending] = useState(false);
  const pushed = useRef<() => void>(undefined);

  useEffect(() => {
    const directories: Partial<Record<CatalogPage, CatalogDirectory>> = { [page]: directory };
    let revision = 0;
    let lastHash: string | undefined;

    async function sync() {
      if (sectionFromPath(window.location.pathname)?.page !== page) return;
      const hash = window.location.hash;
      if (hash === lastHash) return;
      lastHash = hash;
      const current = ++revision;
      const parsed = parseRouteHash(hash);
      const local = directory.platforms.some((platform) => platform.slug === parsed.slug);
      const namedOther = parsed.page && parsed.page !== page;
      if (parsed.slug && parsed.page !== "vps" && (!local || namedOther)) {
        const missing = catalogPages.filter((section) => !directories[section]);
        if (missing.length) {
          setPending(true);
          await Promise.allSettled(missing.map(async (section) => {
            directories[section] = await loadDirectory(section);
          }));
        }
      }

      if (current !== revision || window.location.hash !== hash ||
          sectionFromPath(window.location.pathname)?.page !== page) return;
      const route = routeOnPage(parsed, page, {
        providers: directories.provider?.platforms ?? [],
        agents: directories.agent?.platforms ?? [],
        compute: directories.compute?.platforms ?? [],
      });
      if (route.redirect) {
        const url = new URL(sectionUrl(route.redirect, route.slug, page), window.location.href);
        if (!navigate?.(url, "replace")) window.location.replace(url);
        return;
      }
      setSlug(route.slug);
      setPending(false);
      writeHash(route.slug, false);
      lastHash = window.location.hash;
    }

    const onNavigate = () => void sync();
    const onPush = () => {
      // pushState does not emit hashchange. Invalidate older asynchronous resolutions.
      revision++;
      lastHash = window.location.hash;
    };
    void sync();
    window.addEventListener("hashchange", onNavigate);
    window.addEventListener("popstate", onNavigate);
    pushed.current = onPush;
    return () => {
      revision++;
      pushed.current = undefined;
      window.removeEventListener("hashchange", onNavigate);
      window.removeEventListener("popstate", onNavigate);
    };
  }, [directory, navigate, page]);

  const select = useCallback((next: string) => {
    if (sectionFromPath(window.location.pathname)?.page !== page) return;
    writeHash(next, true);
    pushed.current?.();
    setSlug(next);
    setPending(false);
  }, [page]);

  return { slug, pending, select };
}
