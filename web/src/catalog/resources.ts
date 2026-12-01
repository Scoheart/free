import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadDirectory, loadOfferPage, loadSearchIndex } from "../feeds";
import { catalogPages, type CatalogPage } from "../routes";
import { activeOffers, type CatalogDirectory } from "./model";
import type { Offer } from "./offers";
import { indexSearch, type SearchIndex } from "./search";

type Resource<T> = { status: "ready"; value: T } | { status: "error" };

export function useCatalogResource<T>(
  key: string | null,
  load: (key: string) => Promise<T>,
  initial?: { key: string; value: T },
) {
  const [resources, setResources] = useState(() =>
    new Map<string, Resource<T>>(initial ? [[initial.key, { status: "ready", value: initial.value }]] : []));
  const pending = useRef(new Set<string>());
  const resource = key === null ? undefined : resources.get(key);

  const request = useCallback((key: string) => {
    if (pending.current.has(key)) return;
    pending.current.add(key);
    setResources((current) => {
      if (!current.has(key)) return current;
      const next = new Map(current);
      next.delete(key);
      return next;
    });
    const finish = (result: Resource<T>) => {
      pending.current.delete(key);
      startTransition(() => setResources((current) => new Map(current).set(key, result)));
    };
    void load(key).then((value) => finish({ status: "ready", value }), () => finish({ status: "error" }));
  }, [load]);

  useEffect(() => {
    if (key !== null && !resource) request(key);
  }, [key, request, resource]);

  return { resource, retry: () => { if (key !== null) request(key); } };
}

export function useTimeline(page: CatalogPage, totalPages: number, firstPage: Offer[] | undefined, enabled: boolean, now: number) {
  const [pages, setPages] = useState(() => firstPage && totalPages ? [firstPage] : []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(false);

  const more = useCallback(() => {
    const index = pages.length;
    if (index >= totalPages || pending.current) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    void loadOfferPage(page, index).then((offers) => {
      setPages((current) => current.length === index ? [...current, offers] : current);
    }, () => setError(true)).finally(() => {
      pending.current = false;
      setLoading(false);
    });
  }, [page, pages.length, totalPages]);

  useEffect(() => {
    if (enabled && pages.length === 0 && !error) more();
  }, [enabled, error, more, pages.length]);

  const offers = useMemo(() => activeOffers(pages.flat(), now), [now, pages]);
  return { offers, hasMore: pages.length < totalPages, started: pages.length > 0 || totalPages === 0, loading, error, more };
}

type RelatedCatalog = { page: CatalogPage; directory: CatalogDirectory; search: SearchIndex };

export function useRelatedCatalogs(page: CatalogPage, enabled: boolean, now: number) {
  const [catalogs, setCatalogs] = useState<RelatedCatalog[]>([]);
  useEffect(() => {
    if (!enabled || catalogs.length === catalogPages.length - 1) return;
    let current = true;
    const timer = window.setTimeout(() => {
      const missing = catalogPages.filter((section) => section !== page && !catalogs.some((item) => item.page === section));
      void Promise.allSettled(missing.map(async (section) => {
        const [directory, rows] = await Promise.all([loadDirectory(section), loadSearchIndex(section)]);
        return { page: section, directory, search: indexSearch(rows, now) };
      })).then((loaded) => {
        if (!current) return;
        const next = loaded.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
        if (next.length) setCatalogs((existing) => [...existing, ...next]);
      });
    }, 220);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [catalogs, enabled, now, page]);
  return catalogs;
}
