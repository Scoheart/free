import { useContext, useSyncExternalStore, type ReactNode } from "react";
import { editSharedModelProvidersUrl } from "../catalog/shared-model-providers";
import { sectionTitles, sectionUrl, type Section } from "../routes";
import { followSection, SiteNavigationContext } from "../site/navigation";
import { safeUrl } from "./text";

const mobileWidth = "(max-width: 860px)";

let media: MediaQueryList | undefined;
const mobileQuery = () => media ??= window.matchMedia(mobileWidth);
const mobileListeners = new Set<() => void>();
const notifyMobile = () => mobileListeners.forEach((update) => update());

function subscribeToWidth(update: () => void) {
  if (!mobileListeners.size) mobileQuery().addEventListener("change", notifyMobile);
  mobileListeners.add(update);
  return () => {
    mobileListeners.delete(update);
    if (!mobileListeners.size) mobileQuery().removeEventListener("change", notifyMobile);
  };
}

export function useMobileLayout() {
  return useSyncExternalStore(subscribeToWidth, () => mobileQuery().matches, () => false);
}

export function ExternalLink({ url, className, children }: { url: unknown; className?: string; children: ReactNode }) {
  const href = safeUrl(url);
  if (!href) return null;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

const sections = ["provider", "agent", "compute", "vps"] as const;

const leads: Record<Section, string> = {
  provider: "查看还没过期的模型、网关和 API 额度。离截止最近的排在前面。",
  agent: "编程 Agent、CLI 和 IDE 里还能用的免费额度，附领取步骤。",
  compute: "免费 GPU、云沙箱和按量算力额度，按平台汇总，附领取步骤。",
  vps: "免费机器、两家补货监控，以及黑五优惠。价格和库存以下单页为准。",
};

export function PageHeader({ page, stats, counts, controls }: {
  page: Section;
  stats?: string;
  controls?: ReactNode;
  counts?: Partial<Record<"provider" | "agent" | "compute", number>>;
}) {
  const navigation = useContext(SiteNavigationContext);
  return (
    <header className="top">
      <div className="brand">
        <h1>免费</h1>
        <p className="sr">{leads[page]}</p>
        <p className="stats" id="stats" aria-live="polite">
          {navigation?.pending ? "正在切换到 " + sectionTitles[navigation.pending] + "…" : stats}
        </p>
      </div>
      <nav className="kind-switch" aria-label="栏目">
        {sections.map((section) => (
          <a className="kind" key={section} href={sectionUrl(section, "", page)}
            aria-current={section === page ? "page" : undefined}
            aria-busy={navigation?.pending === section || undefined}
            onClick={(event) => followSection(event, navigation)}>
            {sectionTitles[section]}
            {section !== "vps" && counts?.[section] !== undefined && <span className="kind-count">{counts[section]}</span>}
          </a>
        ))}
      </nav>
      {controls && <div className="top-controls">{controls}</div>}
      {navigation?.retry && (
        <div className="navigation-error" role="alert">
          栏目加载失败 <button type="button" onClick={navigation.retry}>重试</button>
        </div>
      )}
    </header>
  );
}

export function PageFooter({ page }: { page: Section }) {
  return <footer className="foot">{page === "vps"
    ? "库存、价格和资格会变，下单前请打开官方页面核对。页面不展示账号、邮箱或密钥。"
    : "数据来自公开帖子，领取前请自行核对官方条款。页面不展示 API Key。"}
    {page === "provider" && <> · <ExternalLink url={editSharedModelProvidersUrl}>编辑共享模型目录</ExternalLink></>}
  </footer>;
}
