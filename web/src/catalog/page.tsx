import { Tabs } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  offersPerBatch, planSearch, plannedHits,
  type CatalogDirectory, type PlannedGroup, type SearchHit,
} from "./model";
import { isExpired, isSuperseded, summaryStatus, type ClaimStatus, type Offer } from "./offers";
import { CatalogDetail, CatalogTimeline, StatusDot } from "./cards";
import { PageFooter, PageHeader, useMobileLayout } from "../shared/ui";
import {
  catalogPages, parseRouteHash, routeOnPage, sectionUrl, type CatalogPage as Section,
} from "../routes";
import type { CatalogGroups, PlatformGroup } from "./model";
import { redactSecrets } from "../shared/text";

const titles: Record<Section, string> = { provider: "模型", agent: "Agent", compute: "算力" };

interface TabPlatform {
  name: string;
  slug: string;
  offers?: readonly Offer[];
  count?: number;
  status?: ClaimStatus;
}

function tabCount(group: TabPlatform): number {
  return group.count ?? group.offers?.length ?? 0;
}

function tabStatus(group: TabPlatform): ClaimStatus {
  return group.status !== undefined ? group.status : summaryStatus(group.offers ?? []);
}

function writePlatformHash(slug: string, push: boolean) {
  const hash = slug ? "#" + encodeURIComponent(slug) : "";
  if (window.location.hash === hash) return;
  const url = window.location.pathname + window.location.search + hash;
  if (push) window.history.pushState({ slug }, "", url);
  else window.history.replaceState({ slug }, "", url);
}

function stubGroups(directory: CatalogDirectory | undefined): PlatformGroup[] {
  return (directory?.platforms ?? []).map((entry) => ({
    name: entry.name,
    slug: entry.slug,
    offers: [],
    nearest: Infinity,
  }));
}

function catalogFrom(directories: Partial<Record<Section, CatalogDirectory>>): CatalogGroups {
  return {
    providers: stubGroups(directories.provider),
    agents: stubGroups(directories.agent),
    compute: stubGroups(directories.compute),
  };
}

function needsOtherDirectories(hash: string, page: Section, directory: CatalogDirectory): boolean {
  const parsed = parseRouteHash(hash);
  if (!parsed.slug || parsed.page === "vps") return false;
  const local = directory.platforms.some((entry) => entry.slug === parsed.slug);
  const named = parsed.page === "provider" || parsed.page === "agent" || parsed.page === "compute";
  return !local || (named && parsed.page !== page);
}

export function PlatformTabs({ groups, slug, label }: {
  groups: readonly TabPlatform[];
  slug: string;
  label: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [fades, setFades] = useState("");
  const mobile = useMobileLayout();

  function updateFades() {
    const tabs = list.current;
    if (!tabs) return;
    const max = tabs.scrollWidth - tabs.clientWidth;
    const left = max > 8 && tabs.scrollLeft > 6;
    const right = max > 8 && tabs.scrollLeft < max - 6;
    setFades((left ? " can-left" : "") + (right ? " can-right" : ""));
  }

  useLayoutEffect(() => {
    const tabs = list.current;
    if (!tabs) return;
    const layout = () => {
      const current = tabs.querySelector('[aria-selected="true"]');
      if (current) {
        const button = current.getBoundingClientRect();
        const rail = tabs.getBoundingClientRect();
        if (mobile && (button.left < rail.left - 1 || button.right > rail.right + 1)) {
          tabs.scrollLeft += button.left - rail.left - 28;
        } else if (!mobile && button.top < rail.top) {
          tabs.scrollTop -= rail.top - button.top;
        } else if (!mobile && button.bottom > rail.bottom) {
          tabs.scrollTop += button.bottom - rail.bottom;
        }
      }
      updateFades();
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(tabs);
    return () => observer.disconnect();
  }, [groups, slug, mobile]);

  return (
    <div className={"tab-rail" + fades} id="tab-rail">
      <Tabs.List ref={list} className="tabs" id="tabs" loop={false} aria-label={label} onScroll={updateFades}>
        <Tabs.Trigger className="tab" value="">
          <span className="tab-name">全部平台</span>
        </Tabs.Trigger>
        {groups.map((group) => (
          <Tabs.Trigger className="tab" key={group.slug} value={group.slug} data-slug={group.slug}>
            <span className="tab-name">{redactSecrets(group.name)}</span>
            <span className="tab-meta"><span className="tab-count">{tabCount(group)}</span>
              <StatusDot status={tabStatus(group)} />
            </span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </div>
  );
}

function CatalogEmpty({ query, page, matches, clearPlatform }: {
  query: string;
  page: Section;
  matches: { page: Section; count: number; slug: string }[];
  clearPlatform?: () => void;
}) {
  return (
    <div className="empty">
      <p>{clearPlatform ? "此平台没有匹配的活动。" : query.trim()
        ? "没有匹配的平台或活动。换个关键词，或清空搜索。"
        : "暂时没有进行中的免费活动。"}</p>
      {clearPlatform && <button type="button" className="jump-kind" onClick={clearPlatform}>查看全部平台</button>}
      {matches.map(({ page: matchPage, count, slug }) => (
        <p className="empty-switch" key={matchPage}>
          {titles[matchPage]} 里有 {count} 项匹配。
          <a className="jump-kind" href={sectionUrl(matchPage, slug, page)}>切换到 {titles[matchPage]}</a>
        </p>
      ))}
    </div>
  );
}

function activeOffers(offers: readonly Offer[], now: number): Offer[] {
  return offers.filter((offer) => !isExpired(offer, now) && !isSuperseded(offer));
}

export function CatalogPage({ page, directory, now, loadDetail, loadPage, loadPlatform, loadSearch, loadDirectory }: {
  page: Section;
  directory: CatalogDirectory;
  now: number;
  loadDetail?: (id: string) => Promise<Offer>;
  loadPage: (section: Section, index: number) => Promise<Offer[]>;
  loadPlatform: (section: Section, slug: string) => Promise<Offer[]>;
  loadSearch: (section: Section) => Promise<SearchHit[]>;
  loadDirectory: (section: Section) => Promise<CatalogDirectory>;
}) {
  const [directories, setDirectories] = useState<Partial<Record<Section, CatalogDirectory>>>({ [page]: directory });
  const [searches, setSearches] = useState<Partial<Record<Section, SearchHit[]>>>({});
  const [selected, setSelected] = useState(() => {
    if (typeof window === "undefined") return "";
    return routeOnPage(parseRouteHash(window.location.hash), page, catalogFrom({ [page]: directory })).slug;
  });
  const [routeReady, setRouteReady] = useState(() => {
    if (typeof window === "undefined") return true;
    return !needsOtherDirectories(window.location.hash, page, directory);
  });
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(offersPerBatch);
  const [timeline, setTimeline] = useState<{ offer: Offer; platform: string }[]>([]);
  const [detail, setDetail] = useState<Offer[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">(directory.count === 0 ? "ready" : "loading");
  const mobile = useMobileLayout();
  const ticket = useRef(0);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const searchRequests = useRef(new Set<Section>());
  const others = catalogPages.filter((section) => section !== page);
  const localHits = searches[page];
  const hitsForQuery = query.trim() ? localHits : undefined;
  const planned = planSearch(directory.platforms, localHits, query);
  const searchOther = Boolean(query.trim()) && planned.ready && planned.groups.length === 0;

  function ensureSearch(section: Section) {
    if (searches[section] || searchRequests.current.has(section)) return;
    searchRequests.current.add(section);
    loadSearch(section).then((hits) => {
      setSearches((current) => current[section] ? current : { ...current, [section]: hits });
    }).catch(() => {
      searchRequests.current.delete(section);
      if (section === page) setPhase("error");
    });
  }

  useEffect(() => {
    let current = true;
    async function syncRoute() {
      const hash = window.location.hash;
      const parsed = parseRouteHash(hash);
      const local = directory.platforms.some((entry) => entry.slug === parsed.slug);
      const namedOther = parsed.page === "provider" || parsed.page === "agent" || parsed.page === "compute";
      const explicitOther = namedOther && parsed.page !== page;
      let available = directories;
      if (parsed.slug && parsed.page !== "vps" && (!local || explicitOther)) {
        const missing = catalogPages.filter((section) => section !== page && available[section] === undefined);
        if (missing.length) {
          const loaded = await Promise.all(missing.map(async (section) => {
            try {
              return [section, await loadDirectory(section)] as const;
            } catch {
              return [section, undefined] as const;
            }
          }));
          if (!current || window.location.hash !== hash) return;
          const next = { ...available };
          let changed = false;
          for (const [section, groups] of loaded) {
            if (groups && !next[section]) {
              next[section] = groups;
              changed = true;
            }
          }
          if (changed) {
            available = next;
            setDirectories(next);
          }
        }
      }
      const route = routeOnPage(parsed, page, catalogFrom(available));
      if (route.redirect) {
        window.location.replace(sectionUrl(route.redirect, route.slug, page));
        return;
      }
      if (selectedRef.current !== route.slug) setLimit(offersPerBatch);
      setSelected(route.slug);
      setRouteReady(true);
      writePlatformHash(route.slug, false);
    }
    const onNavigate = () => void syncRoute();
    onNavigate();
    window.addEventListener("hashchange", onNavigate);
    window.addEventListener("popstate", onNavigate);
    return () => {
      current = false;
      window.removeEventListener("hashchange", onNavigate);
      window.removeEventListener("popstate", onNavigate);
    };
  }, [directories, directory, loadDirectory, page]);

  useEffect(() => {
    if (!searchOther) return;
    let current = true;
    const missing = catalogPages.filter((section) => section !== page && (!directories[section] || !searches[section]));
    if (!missing.length) return;
    void Promise.all(missing.map(async (section) => {
      try {
        const [dir, hits] = await Promise.all([
          directories[section] ? Promise.resolve(directories[section]) : loadDirectory(section),
          searches[section] ? Promise.resolve(searches[section]) : loadSearch(section),
        ]);
        return [section, dir, hits] as const;
      } catch {
        return [section, undefined, undefined] as const;
      }
    })).then((loaded) => {
      if (!current) return;
      setDirectories((currentDirs) => {
        const next = { ...currentDirs };
        let changed = false;
        for (const [section, dir] of loaded) {
          if (dir && !next[section]) {
            next[section] = dir;
            changed = true;
          }
        }
        return changed ? next : currentDirs;
      });
      setSearches((currentHits) => {
        const next = { ...currentHits };
        let changed = false;
        for (const [section, , hits] of loaded) {
          if (hits && !next[section]) {
            next[section] = hits;
            searchRequests.current.add(section);
            changed = true;
          }
        }
        return changed ? next : currentHits;
      });
    });
    return () => { current = false; };
  }, [directories, loadDirectory, loadSearch, page, searchOther, searches]);

  useEffect(() => {
    if (!routeReady) return;
    const current = ++ticket.current;
    const searching = Boolean(query.trim());
    const alive = () => current === ticket.current;
    if (directory.count === 0) {
      setTimeline([]);
      setDetail([]);
      setHasMore(false);
      setLoadingMore(false);
      setPhase("ready");
      return;
    }
    if (searching && !hitsForQuery) {
      setPhase("loading");
      return;
    }
    if (limit === offersPerBatch) {
      setPhase("loading");
      setLoadingMore(false);
    } else {
      setLoadingMore(true);
    }

    void (async () => {
      try {
        const view = planSearch(directory.platforms, hitsForQuery, query);
        if (selected) {
          const group = searching && view.ready ? view.groups.find((entry) => entry.slug === selected) : undefined;
          if (searching && view.ready && !group) {
            if (!alive()) return;
            setDetail([]);
            setTimeline([]);
            setHasMore(false);
            setLoadingMore(false);
            setPhase("ready");
            return;
          }
          let offers = activeOffers(await loadPlatform(page, selected), now);
          if (group?.ids) {
            const wanted = new Set(group.ids);
            offers = offers.filter((offer) => Boolean(offer.id && wanted.has(offer.id)));
          }
          if (!alive()) return;
          setDetail(offers);
          setTimeline([]);
          setHasMore(false);
          setLoadingMore(false);
          setPhase("ready");
          return;
        }

        if (!searching) {
          const pageCount = Math.min(directory.pages, Math.ceil(limit / offersPerBatch));
          const pages: Offer[][] = [];
          for (let index = 0; index < pageCount; index += 1) pages.push(await loadPage(page, index));
          if (!alive()) return;
          setTimeline(activeOffers(pages.flat(), now).map((offer) => ({ offer, platform: offer.platform || "" })));
          setDetail(null);
          setHasMore(pageCount < directory.pages);
          setLoadingMore(false);
          setPhase("ready");
          return;
        }

        const hits = hitsForQuery ? plannedHits(view.groups, hitsForQuery) : [];
        const windowHits = hits.slice(0, limit);
        const slugs = [...new Set(windowHits.map((hit) => hit.slug))];
        const loaded = await Promise.all(slugs.map((slug) => loadPlatform(page, slug)));
        if (!alive()) return;
        const byId = new Map<string, Offer>();
        for (const offer of loaded.flat()) {
          if (offer.id) byId.set(offer.id, offer);
        }
        const entries = windowHits.flatMap((hit) => {
          const offer = byId.get(hit.id);
          if (!offer || isExpired(offer, now) || isSuperseded(offer)) return [];
          const name = offer.platform || directory.platforms.find((item) => item.slug === hit.slug)?.name || "";
          return [{ offer, platform: name }];
        });
        setTimeline(entries);
        setDetail(null);
        setHasMore(hits.length > limit);
        setLoadingMore(false);
        setPhase("ready");
      } catch {
        if (!alive()) return;
        setLoadingMore(false);
        setPhase("error");
      }
    })();
  }, [directory, hitsForQuery, limit, loadPage, loadPlatform, now, page, query, routeReady, selected]);

  function select(next: string) {
    setSelected(next);
    setLimit(offersPerBatch);
    writePlatformHash(next, true);
  }

  const tabSource: readonly (TabPlatform | PlannedGroup)[] = !query.trim() || !planned.ready
    ? directory.platforms
    : planned.groups;
  let options: TabPlatform[] = tabSource.map((entry) => ({
    name: entry.name,
    slug: entry.slug,
    count: entry.count,
    status: entry.status,
  }));
  if (selected && !options.some((entry) => entry.slug === selected)) {
    const current = directory.platforms.find((entry) => entry.slug === selected);
    options = [{ name: current?.name || selected, slug: selected, count: 0, status: "" }, ...options];
  }
  const selectedPlatform = directory.platforms.find((entry) => entry.slug === selected);
  const detailGroup: PlatformGroup | undefined = selected && detail && detail.length
    ? { name: selectedPlatform?.name || selected, slug: selected, offers: detail, nearest: Infinity }
    : undefined;
  const showTimeline = phase === "ready" && !selected && timeline.length > 0;
  const showEmpty = phase === "ready" && !detailGroup && !showTimeline;
  const activeCount = directory.count;
  const counts: Partial<Record<Section, number>> = {};
  for (const section of catalogPages) {
    const loaded = directories[section];
    if (loaded) counts[section] = loaded.count;
  }
  const stats = !query.trim()
    ? activeCount + " 项进行中 · " + directory.platforms.length + " 个平台"
    : !planned.ready
      ? "正在搜索…"
      : "找到 " + (selected
        ? (planned.groups.some((group) => group.slug === selected) ? "1" : "0")
        : String(planned.groups.length)) + " 个平台 · " + (selected
        ? String(planned.groups.find((group) => group.slug === selected)?.count ?? 0)
        : String(planned.groups.reduce((sum, group) => sum + group.count, 0))) + " 项";
  const matches = searchOther ? others.flatMap((section) => {
    const dir = directories[section];
    const hits = searches[section];
    if (!dir || !hits) return [];
    const found = planSearch(dir.platforms, hits, query);
    if (!found.groups.length) return [];
    return [{
      page: section,
      count: found.groups.reduce((sum, group) => sum + group.count, 0),
      slug: found.groups.length === 1 ? found.groups[0].slug : "",
    }];
  }) : [];

  return (
    <Tabs.Root className="app" value={selected} onValueChange={select}
      orientation={mobile ? "horizontal" : "vertical"}>
      <div className="chrome">
        <PageHeader page={page} stats={stats} counts={counts} />
        <aside className="sidebar">
          <div className="search-wrap" role="search">
            <label className="sr" htmlFor="q">搜索平台或活动</label>
            <input id="q" type="search" placeholder="搜索平台、模型或条款" autoComplete="off"
              spellCheck={false} value={query} onFocus={() => ensureSearch(page)}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setQuery(value);
                setLimit(offersPerBatch);
                if (value.trim()) ensureSearch(page);
              }} />
          </div>
          <p className="legend" aria-hidden="true"><span className="dot success" />已领取
            <span className="dot needs-user" />待操作<span className="dot failed" />失败</p>
          <label className="sr" htmlFor="platform-select">选择平台</label>
          <select id="platform-select" className="platform-select" value={selected}
            onChange={(event) => select(event.currentTarget.value)}>
            <option value="">全部平台</option>
            {options.map((entry) => {
              const status = tabStatus(entry);
              const badge = status === "success" ? "● " : status === "needs-user" ? "◐ " : status === "failed" ? "○ " : "";
              return <option key={entry.slug} value={entry.slug}>
                {badge + redactSecrets(entry.name) + "（" + tabCount(entry) + "）"}
              </option>;
            })}
          </select>
          <PlatformTabs groups={options} slug={selected} label={titles[page] + " 平台"} />
        </aside>
      </div>
      <div className="layout">
        <Tabs.Content value={selected} key={selected} asChild>
          <main className="detail" aria-label={selectedPlatform ? redactSecrets(selectedPlatform.name) : "全部活动"}>
            {phase === "loading" && (
              <div className="empty" role="status"><p>正在加载数据…</p></div>
            )}
            {phase === "error" && (
              <div className="empty" role="alert"><p>暂时无法加载数据。请刷新页面重试。</p></div>
            )}
            {phase === "ready" && detailGroup && <CatalogDetail group={detailGroup} now={now} loadDetail={loadDetail} />}
            {showTimeline && (
              <CatalogTimeline entries={timeline} now={now} hasMore={hasMore} loadingMore={loadingMore}
                onMore={() => setLimit((shown) => shown + offersPerBatch)} loadDetail={loadDetail} />
            )}
            {showEmpty && (
              <CatalogEmpty query={query} page={page} matches={matches}
                clearPlatform={selected && planned.groups.length > 0 ? () => select("") : undefined} />
            )}
          </main>
        </Tabs.Content>
        <PageFooter page={page} />
      </div>
    </Tabs.Root>
  );
}
