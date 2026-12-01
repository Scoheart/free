import { Tabs } from "radix-ui";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { parseRouteHash, sectionUrl } from "../routes";
import { PageFooter, PageHeader, useMobileLayout } from "../shared/ui";
import { VpsContent } from "./content";
import { VpsPlatformFilter } from "./filter";
import { updatedLine, type VpsData } from "./model";
import { findVpsPlatform, interpretVpsHash, listVpsPlatforms } from "./platforms";
import "./styles.css";

function writePlatformHash(slug: string, push: boolean) {
  const hash = slug ? "#" + encodeURIComponent(slug) : "";
  if (window.location.hash === hash) return;
  const url = window.location.pathname + window.location.search + hash;
  if (push) window.history.pushState({ slug }, "", url);
  else window.history.replaceState({ slug }, "", url);
}

function currentSlug(): string {
  if (typeof window === "undefined") return "";
  const route = interpretVpsHash(window.location.hash);
  return route.type === "platform" ? route.slug : "";
}

export function VpsPage({ data }: { data: VpsData }) {
  const platforms = useMemo(() => listVpsPlatforms(data), [data]);
  const [selected, setSelected] = useState(currentSlug);
  const mobile = useMobileLayout();

  useEffect(() => {
    const applyHash = () => {
      const route = interpretVpsHash(window.location.hash);
      if (route.type === "redirect") {
        window.location.replace(sectionUrl(route.page, route.slug, "vps"));
        return;
      }
      if (route.type === "section") {
        setSelected("");
        document.getElementById(route.id)?.scrollIntoView();
        return;
      }
      const platform = findVpsPlatform(platforms, route.slug);
      const canonical = route.slug ? platform?.slug ?? route.slug : "";
      setSelected(canonical);
      const parsed = parseRouteHash(window.location.hash);
      if (route.slug && (parsed.page === "vps" || canonical !== route.slug)) writePlatformHash(canonical, false);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
    };
  }, [platforms]);

  useLayoutEffect(() => {
    const route = interpretVpsHash(window.location.hash);
    if (route.type === "section") document.getElementById(route.id)?.scrollIntoView();
  }, [selected]);

  function select(next: string) {
    setSelected(next);
    writePlatformHash(next, true);
  }

  const active = findVpsPlatform(platforms, selected);
  const stats = active ? updatedLine(data) + " · " + active.name : updatedLine(data);
  return (
    <Tabs.Root className="app" value={selected} onValueChange={select}
      orientation={mobile ? "horizontal" : "vertical"}>
      <div className="chrome">
        <PageHeader page="vps" stats={stats} />
        <VpsPlatformFilter platforms={platforms} slug={selected} onSelect={select} />
      </div>
      <div className="layout">
        <Tabs.Content value={selected} asChild>
          <main className="detail" aria-label={active ? active.name : "全部 VPS"}>
            <VpsContent data={data} slug={selected} onClear={() => select("")} />
          </main>
        </Tabs.Content>
        <PageFooter page="vps" />
      </div>
    </Tabs.Root>
  );
}
