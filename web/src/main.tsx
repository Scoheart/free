import { createRoot, type Root } from "react-dom/client";
import {
  loadDetail, loadDirectory, loadOfferPage, loadPlatformOffers, loadSearchIndex,
  loadVpsDirectory, loadVpsPlatform, loadVpsSections,
} from "./feeds";
import { parseRouteHash, sectionUrl, type Page } from "./routes";
import { PageFooter, PageHeader } from "./shared/ui";
import "./shared/site.css";

function Landing() {
  return (
    <main className="home-wrap">
      <p className="eyebrow">Free</p><h1>免费</h1>
      <p className="lead">正在打开模型、网关和 API 额度。</p>
      <p className="home-links"><a href="provider/">模型</a><a href="agent/">Agent</a><a href="compute/">算力</a><a href="vps/">VPS</a></p>
    </main>
  );
}

function LoadingPage({ page, failed }: { page: Exclude<Page, "home">; failed?: boolean }) {
  return (
    <div className="app">
      <div className="chrome"><PageHeader page={page} /></div>
      <div className="layout">
        <main className="detail">
          <div className="empty" role={failed ? "alert" : "status"}>
            <p>{failed ? "暂时无法加载数据。请刷新页面重试。" : "正在加载数据…"}</p>
          </div>
        </main>
        <PageFooter page={page} />
      </div>
    </div>
  );
}

export async function start(root: Root, page: Page) {
  const parsed = parseRouteHash(window.location.hash);
  if (page === "home") {
    root.render(<Landing />);
    const destination = parsed.page || "provider";
    window.location.replace(sectionUrl(destination, parsed.slug, page));
    return;
  }

  if (page === "vps" && (parsed.page === "agent" || parsed.page === "provider" || parsed.page === "compute")) {
    window.location.replace(sectionUrl(parsed.page, parsed.slug, page));
    return;
  }

  root.render(<LoadingPage page={page} />);
  try {
    if (page === "vps") {
      const [directory, { VpsPage }] = await Promise.all([loadVpsDirectory(), import("./vps/page")]);
      root.render(<VpsPage directory={directory} loadSections={loadVpsSections} loadPlatform={loadVpsPlatform} />);
    } else {
      const now = Date.now();
      const [directory, { CatalogPage }] = await Promise.all([loadDirectory(page), import("./catalog/page")]);
      root.render(<CatalogPage page={page} directory={directory} now={now}
        loadDetail={(id) => loadDetail(page, id)}
        loadPage={loadOfferPage} loadPlatform={loadPlatformOffers}
        loadSearch={loadSearchIndex} loadDirectory={loadDirectory} />);
    }
  } catch {
    root.render(<LoadingPage page={page} failed />);
  }
}

const node = typeof document === "undefined" ? null : document.getElementById("root");
if (node) {
  const page = document.body.dataset.page;
  const known = page === "provider" || page === "agent" || page === "compute" || page === "vps";
  void start(createRoot(node), known ? page : "home");
}
