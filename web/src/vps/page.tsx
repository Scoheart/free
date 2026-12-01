import { Tabs } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { parseRouteHash, sectionUrl } from "../routes";
import { PageFooter, PageHeader, useMobileLayout } from "../shared/ui";
import { vpsDataFrom, type VpsBody, type VpsDirectory } from "../feeds";
import { VpsContent } from "./content";
import { VpsPlatformFilter } from "./filter";
import { updatedLine, type VpsData } from "./model";
import { findVpsPlatform, interpretVpsHash, type VpsPlatform } from "./platforms";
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

function emptyBody(): VpsBody {
  return { free_vps: [], stock: { providers: [], source_notes: [] }, black_friday: { official: [], leads: [], date_note: "" } };
}

export function VpsPage({ directory, loadSections, loadPlatform }: {
  directory: VpsDirectory;
  loadSections: () => Promise<VpsBody>;
  loadPlatform: (slug: string) => Promise<VpsBody>;
}) {
  const platforms = directory.platforms;
  const [selected, setSelected] = useState(currentSlug);
  const [data, setData] = useState<VpsData | null>(null);
  const [scoped, setScoped] = useState<VpsPlatform | undefined>(undefined);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const full = useRef<VpsData | null>(null);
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

  useEffect(() => {
    let cancel = false;
    const platform = selected ? findVpsPlatform(platforms, selected) : undefined;
    void (async () => {
      setPhase("loading");
      try {
        if (selected && !platform) {
          if (cancel) return;
          setScoped(undefined);
          setData(vpsDataFrom(directory, emptyBody()));
          setPhase("ready");
          return;
        }
        if (!selected && full.current) {
          if (cancel) return;
          setScoped(undefined);
          setData(full.current);
          setPhase("ready");
          return;
        }
        if (selected && platform && full.current) {
          if (cancel) return;
          setScoped(undefined);
          setData(full.current);
          setPhase("ready");
          return;
        }
        if (selected && platform) {
          const body = await loadPlatform(platform.slug);
          if (cancel) return;
          setScoped(platform);
          setData(vpsDataFrom(directory, body));
          setPhase("ready");
          return;
        }
        const body = await loadSections();
        if (cancel) return;
        const assembled = vpsDataFrom(directory, body);
        full.current = assembled;
        setScoped(undefined);
        setData(assembled);
        setPhase("ready");
      } catch {
        if (!cancel) setPhase("error");
      }
    })();
    return () => { cancel = true; };
  }, [directory, loadPlatform, loadSections, platforms, selected]);

  useLayoutEffect(() => {
    if (phase !== "ready" || selected) return;
    const route = interpretVpsHash(window.location.hash);
    if (route.type === "section") document.getElementById(route.id)?.scrollIntoView();
  }, [phase, selected]);

  function select(next: string) {
    setSelected(next);
    writePlatformHash(next, true);
  }

  const active = findVpsPlatform(platforms, selected);
  const stats = active ? updatedLine(directory) + " · " + active.name : updatedLine(directory);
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
            {phase === "loading" && <div className="empty" role="status"><p>正在加载数据…</p></div>}
            {phase === "error" && <div className="empty" role="alert"><p>暂时无法加载数据。请刷新页面重试。</p></div>}
            {phase === "ready" && data && (
              <VpsContent data={data} slug={scoped ? "" : selected} platform={scoped} onClear={() => select("")} />
            )}
          </main>
        </Tabs.Content>
        <PageFooter page="vps" />
      </div>
    </Tabs.Root>
  );
}
