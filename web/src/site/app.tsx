import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { sectionFromPath, sectionTitles, type Section } from "../routes";
import { LoadingPage } from "../shared/loading-page";
import { SiteNavigationContext, type NavigationMode } from "./navigation";
import { loadScreen } from "./load-screen";

interface Screen {
  page: Section;
  content: ReactElement;
}

type Destination = { url: URL; page: Section; mode: NavigationMode };

function writeLocation(url: URL, mode: NavigationMode) {
  if (mode === "pop" || url.href === window.location.href) return;
  window.history[mode === "replace" ? "replaceState" : "pushState"](null, "", url);
}

export function SiteApp({ initialPage, initialContent }: { initialPage: Section; initialContent?: ReactElement }) {
  const [screen, setScreen] = useState<Screen | null>(() => initialContent
    ? { page: initialPage, content: initialContent } : null);
  const displayed = useRef(screen);
  const [pending, setPending] = useState<Section>();
  const [failure, setFailure] = useState<Destination>();
  const revision = useRef(0);
  const restoreNavigationFocus = useRef(false);

  const navigate = useCallback((url: URL, mode: NavigationMode) => {
    const location = window.location;
    const target = sectionFromPath(url.pathname);
    const current = sectionFromPath(location.pathname);
    if (!target || !current || url.origin !== location.origin || target.base !== current.base) return false;

    const page = target.page;
    const request = ++revision.current;
    setFailure(undefined);
    if (displayed.current?.page === page) {
      setPending(undefined);
      const oldURL = location.href;
      writeLocation(url, mode);
      if (oldURL !== location.href) {
        window.dispatchEvent(new HashChangeEvent("hashchange", { oldURL, newURL: location.href }));
      }
      return true;
    }

    setPending(page);
    void loadScreen(page, url.hash).then((content) => {
      if (revision.current !== request) return;
      restoreNavigationFocus.current = mode === "push" &&
        Boolean(document.activeElement?.closest(".kind-switch"));
      writeLocation(url, mode);
      const next = { page, content };
      displayed.current = next;
      setScreen(next);
      setPending(undefined);
    }, () => {
      if (revision.current !== request) return;
      setFailure({ url, page, mode });
      setPending(undefined);
    });
    return true;
  }, []);

  useEffect(() => {
    const onPop = () => { navigate(new URL(window.location.href), "pop"); };
    if (!initialContent) onPop();
    window.addEventListener("popstate", onPop);
    return () => {
      revision.current++;
      window.removeEventListener("popstate", onPop);
    };
  }, [initialContent, navigate]);

  const page = screen?.page ?? failure?.page ?? pending ?? initialPage;
  useLayoutEffect(() => {
    document.body.dataset.page = page;
    document.title = "免费 · " + sectionTitles[page];
    if (restoreNavigationFocus.current) {
      restoreNavigationFocus.current = false;
      document.querySelector<HTMLElement>('.kind[aria-current="page"]')?.focus({ preventScroll: true });
    }
  }, [page]);

  const navigation = useMemo(() => ({
    navigate,
    pending,
    retry: failure ? () => { navigate(failure.url, failure.mode); } : undefined,
  }), [failure, navigate, pending]);

  return (
    <SiteNavigationContext.Provider value={navigation}>
      {screen?.content ?? <LoadingPage page={page} failed={Boolean(failure)} />}
    </SiteNavigationContext.Provider>
  );
}
