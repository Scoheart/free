import { startTransition, useCallback, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { loadDetail, loadPlatformOffers, loadSearchIndex } from "../feeds";
import { sectionTitles, sectionUrl, type CatalogPage as Section } from "../routes";
import { normalize } from "../shared/text";
import { PageFooter, PageHeader } from "../shared/ui";
import { followSection, SiteNavigationContext } from "../site/navigation";
import { CatalogDetail, CatalogTimeline } from "./cards";
import { activeOffers, offersPerBatch, type CatalogDirectory } from "./model";
import { useCatalogRoute } from "./navigation";
import type { Offer } from "./offers";
import { catalogPanelId, platformTabId, PlatformPicker } from "./platform-tabs";
import { useCatalogResource, useRelatedCatalogs, useTimeline } from "./resources";
import { indexSearch, searchCatalog } from "./search";

const prerenderedOffers = 8;

interface RelatedMatch {
  page: Section;
  count: number;
  slug: string;
}

function Empty({ query, page, matches, clearPlatform }: {
  query: string;
  page: Section;
  matches: RelatedMatch[];
  clearPlatform?: () => void;
}) {
  const navigation = useContext(SiteNavigationContext);
  return (
    <div className="empty">
      <p>{clearPlatform ? "此平台没有匹配的活动。" : query
        ? "没有匹配的平台或活动。换个关键词，或清空搜索。"
        : "暂时没有进行中的免费活动。"}</p>
      {clearPlatform && <button type="button" className="jump-kind" onClick={clearPlatform}>查看全部平台</button>}
      {matches.map(({ page: matchPage, count, slug }) => (
        <p className="empty-switch" key={matchPage}>
          {sectionTitles[matchPage]} 里有 {count} 项匹配。
          <a className="jump-kind" href={sectionUrl(matchPage, slug, page)}
            onClick={(event) => followSection(event, navigation)}>切换到 {sectionTitles[matchPage]}</a>
        </p>
      ))}
    </div>
  );
}

export interface CatalogSnapshot {
  directory: CatalogDirectory;
  now: number;
  firstPage?: Offer[];
}

interface CatalogPageProps extends CatalogSnapshot {
  page: Section;
  initialPlatform?: { slug: string; offers: Offer[] };
  prerendered?: boolean;
}

interface Results {
  element: ReactElement;
  slug: string;
  query: string;
}

export function CatalogPage({ page, directory, now, firstPage, initialPlatform, prerendered = true }: CatalogPageProps) {
  // Keep the first client render identical to the generated HTML, then use the visit time for expiration.
  const [asOf, setAsOf] = useState(now);
  useEffect(() => { setAsOf(Date.now()); }, []);

  const { slug, pending: resolvingRoute, select } = useCatalogRoute(page, directory, initialPlatform?.slug);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [shown, setShown] = useState(offersPerBatch);
  const [preview, setPreview] = useState(prerendered && (firstPage?.length ?? 0) > prerenderedOffers);
  const panel = useRef<HTMLElement>(null);
  const search = useDeferredValue(normalize(query));
  const browsing = !search && !resolvingRoute;
  const showingPreview = preview && browsing && !slug;

  useEffect(() => {
    if (!prerendered || !firstPage || firstPage.length <= prerenderedOffers) return;
    // Paint the prerendered rows and tabs before mounting the rest of the first page.
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => startTransition(() => setPreview(false)));
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(nextFrame);
    };
  }, [firstPage, prerendered]);

  const timeline = useTimeline(page, directory.pages, firstPage, browsing && !slug, asOf);
  const platformLoader = useCallback((selected: string) => loadPlatformOffers(page, selected), [page]);
  const platform = useCatalogResource(browsing && slug ? slug : null, platformLoader,
    initialPlatform && { key: initialPlatform.slug, value: initialPlatform.offers });
  const searchLoader = useCallback(() => loadSearchIndex(page), [page]);
  const searchFeed = useCatalogResource(searchFocused || search ? page : null, searchLoader);
  const searchRows = searchFeed.resource?.status === "ready" ? searchFeed.resource.value : undefined;

  const index = useMemo(() => searchRows && indexSearch(searchRows, asOf), [asOf, searchRows]);
  const plan = useMemo(() => search && index ? searchCatalog(directory.platforms, index, search) : null,
    [directory.platforms, index, search]);
  const searchElsewhere = plan !== null && plan.rows.length === 0;
  const related = useRelatedCatalogs(page, searchElsewhere, asOf);
  const matches = useMemo(() => searchElsewhere ? related.flatMap(({ page, directory, search: index }) => {
    const found = searchCatalog(directory.platforms, index, search);
    return found.rows.length ? [{
      page,
      count: found.rows.length,
      slug: found.groups.length === 1 ? found.groups[0].slug : "",
    }] : [];
  }) : [], [related, search, searchElsewhere]);

  const selectedPlatform = directory.platforms.find((item) => item.slug === slug);
  const options = useMemo(() => {
    const groups = plan?.groups ?? directory.platforms;
    if (!selectedPlatform || groups.some((item) => item.slug === slug)) return groups;
    return [{ ...selectedPlatform, count: 0, status: "" as const }, ...groups];
  }, [directory.platforms, plan, selectedPlatform, slug]);
  const choosePlatform = useCallback((next: string) => {
    setShown(offersPerBatch);
    select(next);
  }, [select]);

  const platformRows = platform.resource?.status === "ready" ? platform.resource.value : undefined;
  const selectedOffers = useMemo(() => {
    if (plan) return plan.byPlatform.get(slug);
    return platformRows && activeOffers(platformRows, asOf);
  }, [asOf, plan, platformRows, slug]);
  const group = useMemo(() => selectedPlatform && selectedOffers?.length ? {
    name: selectedPlatform.name,
    slug,
    offers: selectedOffers,
    nearest: Infinity,
  } : undefined, [selectedOffers, selectedPlatform, slug]);
  const entries = useMemo(() => {
    if (slug || (search && !plan)) return [];
    if (plan) return plan.rows.slice(0, shown).map(({ offer }) => ({ offer, platform: offer.platform ?? "" }));
    const offers = showingPreview ? timeline.offers.slice(0, prerenderedOffers) : timeline.offers;
    return offers.map((offer) => ({ offer, platform: offer.platform ?? "" }));
  }, [plan, search, showingPreview, shown, slug, timeline.offers]);

  const timelineStatus = timeline.started ? "ready" : timeline.error ? "error" : "loading";
  const platformStatus = platform.resource?.status ?? "loading";
  const searchStatus = searchFeed.resource?.status ?? "loading";
  const status = resolvingRoute ? "loading" : search ? searchStatus : slug ? platformStatus : timelineStatus;
  const retry = search ? searchFeed.retry : slug ? platform.retry : timeline.more;
  const hasMore = plan ? plan.rows.length > shown : !showingPreview && timeline.hasMore;
  const moreSearch = useCallback(() => setShown((count) => count + offersPerBatch), []);
  const detailLoader = useCallback((id: string) => loadDetail(page, id), [page]);

  const committed = useRef<Results>(undefined);
  const ready = status === "ready" ? {
    slug,
    query: search,
    element: group ? <CatalogDetail group={group} now={asOf} loadDetail={detailLoader} />
      : !slug && (entries.length > 0 || (!search && hasMore)) ? (
        <CatalogTimeline entries={entries} now={asOf} hasMore={hasMore} loadingMore={!search && timeline.loading}
          errorMore={!search && timeline.error} onMore={search ? moreSearch : timeline.more} loadDetail={detailLoader} />
      ) : <Empty query={search} page={page} matches={matches}
        clearPlatform={slug && plan?.groups.length ? () => choosePlatform("") : undefined} />,
  } : undefined;
  const visible = ready ?? committed.current;

  useLayoutEffect(() => { if (ready) committed.current = ready; }, [ready]);
  useLayoutEffect(() => {
    const detail = panel.current;
    if (!detail) return;
    detail.scrollTop = 0;
    if (detail.parentElement) detail.parentElement.scrollTop = 0;
  }, [visible?.query, visible?.slug]);

  const stats = !search ? directory.count + " 项进行中 · " + directory.platforms.length + " 个平台"
    : searchStatus === "error" ? "搜索加载失败"
    : !plan ? "正在搜索…"
    : "找到 " + (slug ? Number(Boolean(selectedOffers?.length)) : plan.groups.length) + " 个平台 · " +
      (slug ? selectedOffers?.length ?? 0 : plan.rows.length) + " 项";
  const counts = { [page]: directory.count, ...Object.fromEntries(related.map((item) => [item.page, item.directory.count])) };

  return (
    <div className="app catalog-app">
      <div className="chrome">
        <PageHeader page={page} stats={status === "loading" && visible ? "正在加载活动…" : stats} counts={counts} />
        <aside className="sidebar">
          <div className="search-wrap" role="search">
            <label className="sr" htmlFor="q">搜索平台或活动</label>
            <input id="q" type="search" placeholder="搜索平台、模型或条款" autoComplete="off"
              spellCheck={false} value={query} onFocus={() => setSearchFocused(true)}
              onChange={(event) => {
                setQuery(event.currentTarget.value);
                setShown(offersPerBatch);
              }} />
          </div>
          <p className="legend" aria-hidden="true"><span className="dot success" />已领取
            <span className="dot needs-user" />待操作<span className="dot failed" />失败</p>
          <PlatformPicker groups={options} slug={slug} label={sectionTitles[page] + " 平台"} onSelect={choosePlatform} preview={showingPreview} />
        </aside>
      </div>
      <div className="layout">
        <main ref={panel} className="detail" role="tabpanel" id={catalogPanelId} tabIndex={0}
          aria-labelledby={platformTabId(visible?.slug ?? slug)} aria-busy={status === "loading" || undefined}>
          {status === "loading" && !visible && <div className="empty" role="status"><p>正在加载数据…</p></div>}
          {status === "error" && <div className="empty" role="alert">
            <p>暂时无法加载数据。</p>
            <button type="button" className="jump-kind" onClick={retry}>重试</button>
          </div>}
          {visible?.element}
        </main>
        <PageFooter page={page} />
      </div>
    </div>
  );
}
