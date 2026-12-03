import { Tabs } from "radix-ui";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { parseRouteHash, sectionFromPath, sectionUrl } from "../routes";
import { PageFooter, PageHeader, useMobileLayout } from "../shared/ui";
import { SiteNavigationContext } from "../site/navigation";
import { vpsDataFrom, type VpsBody, type VpsDirectory } from "../feeds";
import { VpsContent } from "./content";
import { VpsPlatformSelect, VpsPlatformTabs } from "./filter";
import { updatedLine, type VpsData } from "./model";
import { findVpsPlatform, interpretVpsHash, type VpsPlatform } from "./platforms";
import "./styles.css";

type LoadSections = () => Promise<VpsBody>;
type LoadPlatform = (slug: string) => Promise<VpsBody>;

interface VpsView {
  slug: string;
  data: VpsData;
  platform?: VpsPlatform;
}

function writePlatformHash(slug: string, push: boolean) {
  const hash = slug ? "#" + encodeURIComponent(slug) : "";
  if (window.location.hash === hash) return;
  const url = window.location.pathname + window.location.search + hash;
  if (push) window.history.pushState({ slug }, "", url);
  else window.history.replaceState({ slug }, "", url);
}

function platformSlug(directory: VpsDirectory, hash: string): string {
  const route = interpretVpsHash(hash);
  if (route.type !== "platform") return "";
  return findVpsPlatform(directory.platforms, route.slug)?.slug ?? route.slug;
}

async function readView(
  directory: VpsDirectory, slug: string, loadSections: LoadSections, loadPlatform: LoadPlatform, full?: VpsData,
): Promise<VpsView> {
  const platform = findVpsPlatform(directory.platforms, slug);
  if (slug && !platform) return { slug, data: vpsDataFrom(directory, {}) };
  if (full) return { slug, data: full };
  if (platform) return { slug, data: vpsDataFrom(directory, await loadPlatform(platform.slug)), platform };
  return { slug, data: vpsDataFrom(directory, await loadSections()) };
}

export function loadVpsView(directory: VpsDirectory, hash: string, loadSections: LoadSections, loadPlatform: LoadPlatform) {
  return readView(directory, platformSlug(directory, hash), loadSections, loadPlatform);
}

export function VpsPage({ directory, initial, loadSections, loadPlatform }: {
  directory: VpsDirectory;
  initial: VpsView;
  loadSections: LoadSections;
  loadPlatform: LoadPlatform;
}) {
  const [selected, setSelected] = useState(initial.slug);
  const [view, setView] = useState(initial);
  const [failure, setFailure] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const full = useRef(initial.slug ? undefined : initial.data);
  const navigate = useContext(SiteNavigationContext)?.navigate;
  const mobile = useMobileLayout();

  useEffect(() => {
    const applyHash = () => {
      if (sectionFromPath(window.location.pathname)?.page !== "vps") return;
      const hash = window.location.hash;
      const route = interpretVpsHash(hash);
      if (route.type === "redirect") {
        const url = new URL(sectionUrl(route.page, route.slug, "vps"), window.location.href);
        if (!navigate?.(url, "replace")) window.location.replace(url);
        return;
      }
      const slug = platformSlug(directory, hash);
      setSelected(slug);
      if (route.type === "platform" && route.slug && (parseRouteHash(hash).page === "vps" || slug !== route.slug)) {
        writePlatformHash(slug, false);
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
    };
  }, [directory, navigate]);

  useEffect(() => {
    if (view.slug === selected) return;
    let cancel = false;
    setFailure(undefined);
    void readView(directory, selected, loadSections, loadPlatform, full.current).then((next) => {
      if (cancel) return;
      if (!selected) full.current = next.data;
      setView(next);
    }, () => {
      if (!cancel) setFailure(selected);
    });
    return () => { cancel = true; };
  }, [attempt, directory, loadPlatform, loadSections, selected, view.slug]);

  const ready = view.slug === selected;
  const error = !ready && failure === selected;
  useLayoutEffect(() => {
    if (!ready || selected) return;
    const route = interpretVpsHash(window.location.hash);
    if (route.type === "section") document.getElementById(route.id)?.scrollIntoView();
  }, [ready, selected]);

  function select(next: string) {
    if (sectionFromPath(window.location.pathname)?.page !== "vps") return;
    setSelected(next);
    writePlatformHash(next, true);
  }

  const active = findVpsPlatform(directory.platforms, view.slug);
  const stats = active ? updatedLine(directory) + " · " + active.name : updatedLine(directory);
  return (
    <Tabs.Root className="app" value={selected} onValueChange={select}
      orientation={mobile ? "horizontal" : "vertical"}>
      <div className="chrome">
        <PageHeader page="vps" stats={!ready && !error ? "正在加载活动…" : stats} controls={
          <VpsPlatformSelect platforms={directory.platforms} slug={selected} onSelect={select} />
        } />
      </div>
      <div className="layout">
        <aside className="sidebar"><VpsPlatformTabs platforms={directory.platforms} slug={selected} /></aside>
        <Tabs.Content value={selected} asChild>
          <main className="detail" aria-label={active ? active.name : "全部 VPS"} aria-busy={!ready && !error || undefined}>
            {error && <div className="empty" role="alert">
              <p>暂时无法加载数据。</p>
              <button className="jump-kind" type="button" onClick={() => setAttempt((count) => count + 1)}>重试</button>
            </div>}
            <VpsContent data={view.data} slug={view.platform ? "" : view.slug} platform={view.platform} onClear={() => select("")} />
          </main>
        </Tabs.Content>
        <PageFooter page="vps" />
      </div>
    </Tabs.Root>
  );
}
