import {quotaLabel} from "./free-quota";
import { Collapsible } from "radix-ui";
import { Fragment, memo, useEffect, useRef, useState } from "react";
import type { PlatformGroup } from "./model";
import { observeFoldOverflow } from "./fold-overflow";
import {
  autoClaimView, claimGuideOf, deadlineMs, deadlineOf, fmtDeadlineBJ, itemUrl,
  statusLabels, summaryStatus, titleOf, type ClaimStatus, type GuideStep, type Offer,
} from "./offers";
import { categoryOf, goUrl } from "./platforms";
import { SharedModelDetails } from "./shared-model-details";
import { ExternalLink, useMobileLayout } from "../shared/ui";
import { linkLabel, normalize, redactSecrets, safeUrl } from "../shared/text";

export function StatusDot({ status }: { status: ClaimStatus }) {
  if (!status) return null;
  const label = statusLabels[status];
  return <span className={"dot " + status} title={label}><span className="sr">{label}</span></span>;
}

function Paragraphs({ text, className }: { text: string; className: string }) {
  return text.split(/\n{2,}/).filter((part) => part.trim()).map((part, index) => (
    <p className={className} key={index}>
      {part.split("\n").filter((line) => line.trim()).map((line, lineIndex) => (
        <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{line}</Fragment>
      ))}
    </p>
  ));
}

function OfferIntro({ summary, terms }: { summary: string; terms: string }) {
  const mobile = useMobileLayout();
  const textRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const text = textRef.current;
    if (!text || !mobile || expanded) return;
    return observeFoldOverflow(text, setOverflow);
  }, [mobile, expanded, summary, terms]);

  return (
    <section className="offer-intro" aria-label="详情介绍">
      <div className="fold-text" ref={textRef} data-collapsed={!expanded ? "true" : undefined}>
        {summary && <Paragraphs text={summary} className="body" />}
        {terms && <Paragraphs text={terms} className="body" />}
      </div>
      <button className="fold-toggle" type="button" aria-expanded={expanded}
        hidden={!mobile || (!overflow && !expanded)} onClick={() => setExpanded(!expanded)}>
        {expanded ? "收起" : "展开"}
      </button>
    </section>
  );
}

function ClaimSteps({ steps }: { steps: GuideStep[] }) {
  const mobile = useMobileLayout();
  const [choice, setChoice] = useState<boolean>();
  const guideLength = steps
    .map(({ step, detail, url, note }) => step + detail + (safeUrl(url) ? linkLabel(url) : "") + (note ? "注意" + note : ""))
    .join("").replace(/\s+/g, "").length;
  const open = !mobile || (choice ?? (steps.length < 3 && guideLength <= 180));

  return (
    <section className="block steps-block">
      <Collapsible.Root className="steps" open={open} onOpenChange={setChoice}>
        <Collapsible.Trigger className="steps-summary" disabled={!mobile}>
          <span className="steps-label">领取步骤</span>
          <span className="steps-count">{steps.length}</span>
        </Collapsible.Trigger>
        <Collapsible.Content>
          <ol className="guide">
            {steps.map((step, index) => (
              <li key={index}>
                {step.step && <p className="guide-title">{step.step}</p>}
                {step.detail && <Paragraphs text={step.detail} className="guide-detail" />}
                <ExternalLink url={step.url} className="guide-link">{linkLabel(step.url)}</ExternalLink>
                {step.note && <p className="guide-note"><span className="note-label">注意</span>{step.note}</p>}
              </li>
            ))}
          </ol>
        </Collapsible.Content>
      </Collapsible.Root>
    </section>
  );
}

const OfferCard = memo(function OfferCard({ offer, urgent, platform, loadDetail }: {
  offer: Offer;
  urgent: boolean;
  platform?: string;
  loadDetail?: (id: string) => Promise<Offer>;
}) {
  const [loaded, setLoaded] = useState<Offer | null>(null);
  const [guideState, setGuideState] = useState<"idle" | "loading" | "error">("idle");
  const shown = loaded ?? offer;
  const summary = redactSecrets(shown.summary).trim();
  const rawTerms = redactSecrets(shown.free_terms).trim();
  const terms = normalize(rawTerms) === normalize(summary) ? "" : rawTerms;
  const beijing = fmtDeadlineBJ(deadlineOf(shown));
  const dueSoon = beijing && (loaded ? urgentDeadline(loaded, Date.now()) : urgent);
  const claim = autoClaimView(shown);

  function openDetail() {
    if (!loadDetail || !offer.id || guideState === "loading") return;
    setGuideState("loading");
    void loadDetail(offer.id).then((detail) => {
      setLoaded(detail);
      setGuideState("idle");
    }, () => setGuideState("error"));
  }

  const steps = claimGuideOf(shown);
  const guideLabel = guideState === "loading" ? "正在加载领取步骤…"
    : guideState === "error" ? "领取步骤加载失败，点此重试"
    : loaded ? "没有领取步骤"
    : "查看领取步骤";
  const href = safeUrl(goUrl(shown));
  const source = safeUrl(itemUrl(shown));

  const canLoadGuide = !loaded && (offer.has_detail || (steps.length === 0 && offer.has_guide));
  return (
    <article className="offer" data-kind={categoryOf(shown)} data-claim={claim?.kind} data-urgent={dueSoon ? "" : undefined}>
      <div className="offer-meta">
        <div className="offer-tags">
          {platform && <p className="offer-platform">{redactSecrets(platform)}</p>}
          {claim && <span className={"auto-claim " + claim.kind}>{claim.label}</span>}
        </div>
        {beijing ? <p className={dueSoon ? "deadline soon" : "deadline"}>截止 {beijing}</p>
          : <p className="deadline quiet">未标明截止时间</p>}
      </div>
      <h3 className="offer-title">{redactSecrets(titleOf(shown))}</h3>
      {claim && (claim.note || claim.at) && (
        <p className="auto-claim-note">
          {claim.note && <span className="auto-claim-text">{claim.note}</span>}
          {claim.at && <span className="auto-claim-at">{claim.at}</span>}
        </p>
      )}
      {shown.free_quota && shown.free_quota.status!=="unknown" && <p className="body">{quotaLabel(shown.free_quota)}</p>}
      {(summary || terms) && <OfferIntro summary={summary} terms={terms} />}
      {(href || source || canLoadGuide) && (
        <div className="offer-actions">
          <ExternalLink url={href} className="go">去领取</ExternalLink>
          {canLoadGuide && (
            <button className="guide-load" type="button" disabled={guideState === "loading" || Boolean(loaded)} onClick={openDetail}>
              {offer.has_detail ? (guideState==="loading"?"正在加载…":guideState==="error"?"加载失败，重试":"查看完整详情") : guideLabel}
            </button>
          )}
          {source !== href && <ExternalLink url={source} className="source">来源</ExternalLink>}
        </div>
      )}
      {steps.length > 0 && <ClaimSteps steps={steps} />}
      {offer.section === "provider" && <SharedModelDetails offer={{ ...offer, ...shown }} />}
    </article>
  );
});

const urgentDeadline = (offer: Offer, now: number) => deadlineMs(offer) - now <= 2 * 86_400_000;

export const CatalogDetail = memo(function CatalogDetail({ group, now, loadDetail }: {
  group: PlatformGroup;
  now: number;
  loadDetail?: (id: string) => Promise<Offer>;
}) {
  const status = summaryStatus(group.offers);
  return (
    <div className="detail-inner">
      <header className="platform-head">
        <p className="kicker">平台</p>
        <h2>{redactSecrets(group.name)}</h2>
        <p className="platform-meta">
          <span>{group.offers.length} 项进行中</span>
          <StatusDot status={status} />
          {status && <span className="dot-label">{statusLabels[status]}</span>}
        </p>
      </header>
      {group.offers.map((offer, index) => (
        <OfferCard key={offer.id ?? index} offer={offer} urgent={urgentDeadline(offer, now)} loadDetail={loadDetail} />
      ))}
    </div>
  );
});

export const CatalogTimeline = memo(function CatalogTimeline({ entries, now, hasMore, loadingMore, errorMore, onMore, loadDetail }: {
  entries: readonly { offer: Offer; platform: string }[];
  now: number;
  hasMore: boolean;
  loadingMore?: boolean;
  errorMore?: boolean;
  onMore: () => void;
  loadDetail?: (id: string) => Promise<Offer>;
}) {
  return (
    <div className="detail-inner">
      <header className="platform-head">
        <h2>全部活动</h2>
        <p className="platform-meta">按截止时间排序</p>
      </header>
      {entries.map(({ offer, platform }, index) => (
        <OfferCard key={offer.id ?? index} offer={offer} urgent={urgentDeadline(offer, now)} platform={platform} loadDetail={loadDetail} />
      ))}
      {hasMore && (
        <button type="button" className="jump-kind timeline-more" onClick={onMore} disabled={loadingMore}>
          {loadingMore ? "正在加载…" : errorMore ? "加载失败，点此重试" : "加载更多活动"}
        </button>
      )}
    </div>
  );
});
