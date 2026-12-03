import { Fragment, type ReactNode } from "react";
import { ExternalLink } from "../shared/ui";
import { asList, beijingTime, hostnameOf, linkLabel, normalize, safeUrl, textOf } from "../shared/text";
import type { Conditions, FreeOffer, Lead, OfficialSale, StockPlan, Vendor, VpsData } from "./model";
import { viewVps, viewVpsPlatform, type VpsPlatform } from "./platforms";

type Definition = [label: string, value: string];

function Definitions({ rows, className }: { rows: readonly Definition[]; className: string }) {
  if (!rows.length) return null;
  return <dl className={className}>
    {rows.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

const specLabels: Record<string, string> = {
  as_claimed: "来源所述配置",
  as_claimed_from_docs_post: "文档帖所述配置",
  as_claimed_from_official: "官方所述配置",
  as_claimed_from_official_blog: "官方博客所述配置",
  as_claimed_from_test_post: "测试帖所述配置",
  as_claimed_updated: "帖子提到的更新",
  conflicting_claim_still_circulating: "仍在流传的另一种说法",
};

function Specs({ specs }: { specs: FreeOffer["specs"] }) {
  const rows = asList(specs).flatMap<Definition>((spec) => {
    const rawLabel = textOf(spec?.label);
    const label = Object.hasOwn(specLabels, rawLabel) ? specLabels[rawLabel] : rawLabel;
    const value = textOf(spec?.value);
    return label || value ? [[label || "说明", value]] : [];
  });
  return <Definitions rows={rows} className="spec-grid" />;
}

function conditionsOf(raw: Conditions | null | undefined): Definition[] {
  const card = raw?.card_required === true ? "要绑卡" : raw?.card_required === false ? "不绑卡" : "";
  const cardText = [card, textOf(raw?.card_notes)].filter(Boolean).join(" · ");
  const rows: Definition[] = [
    ["绑卡", cardText], ["区域", textOf(raw?.region_limits)], ["闲置回收", textOf(raw?.idle_reclaim)],
    ["截止", textOf(raw?.deadline)], ["截止说明", textOf(raw?.deadline_note)],
  ];
  return rows.filter(([, value]) => value);
}

const freeKinds: Record<string, string> = {
  always_free: "一直免费", "always free": "一直免费", trial: "试用额度", "trial credit": "试用额度",
  student: "学生额度", education: "学生额度", paas: "非 root 的 PaaS", "non root paas": "非 root 的 PaaS",
};

function FreeCard({ offer }: { offer: FreeOffer }) {
  const kind = normalize(offer.type);
  const label = textOf(offer.type_label) ||
    (Object.hasOwn(freeKinds, kind) ? freeKinds[kind] : textOf(offer.type)) || "其他";
  const posts = asList(offer.posts).flatMap((post) => {
    const href = safeUrl(post?.url);
    if (!href) return [];
    const fromX = ["x.com", "twitter.com", "mobile.twitter.com"].includes(hostnameOf(href));
    const title = [fromX ? "据 X 上的帖子" : "来源帖子", textOf(post?.time_beijing), textOf(post?.author)]
      .filter(Boolean).join(" · ");
    return [{ href, title }];
  });
  const notes = textOf(offer.notes);
  return (
    <article className="offer vps-card">
      <div className="offer-top">
        <div className="offer-heading">
          <span className="type-pill">{label}</span>
          <h3 className="offer-title">{textOf(offer.provider) || "未命名"}</h3>
        </div>
        <div className="offer-actions"><ExternalLink url={offer.official_url} className="go">官网</ExternalLink></div>
      </div>
      <Specs specs={offer.specs} />
      <Definitions rows={conditionsOf(offer.free_conditions)} className="cond-grid" />
      {posts.length > 0 && <div className="post-list">
        {posts.map(({ href, title }, index) => <ExternalLink url={href} key={index}>{title}</ExternalLink>)}
      </div>}
      {notes && <p className="body">{notes}</p>}
    </article>
  );
}

function PlanCard({ plan }: { plan: StockPlan }) {
  const available = plan.stock === "in_stock";
  const config = textOf(plan.config);
  const price = textOf(plan.price);
  const restock = textOf(plan.last_restock);
  const links = asList(plan.order_urls).flatMap((link) => {
    const href = safeUrl(link?.url);
    return href ? [{ href, label: textOf(link?.label) || linkLabel(href) }] : [];
  });
  return (
    <article className="plan">
      <div className="plan-top">
        <span className={"stock-pill " + (available ? "in" : "out")}>{available ? "有货" : "缺货"}</span>
        <h4>{textOf(plan.display_name) || textOf(plan.key) || "套餐"}</h4>
        {plan.limited === true && <span className="limited-pill">限量</span>}
      </div>
      {config ? <p className="plan-config">{config}</p> : <Specs specs={plan.specs} />}
      {price && <p className="plan-price">{price}</p>}
      {restock && <p className="plan-restock">最近补货 {restock}</p>}
      {links.length > 0 && <p className="plan-links">
        {links.map(({ href, label }, index) => <ExternalLink key={index} url={href} className="guide-link">{label}</ExternalLink>)}
      </p>}
      {!price && !links.length && <p className="quiet-line">目录里没有对应的价格和下单链接</p>}
    </article>
  );
}

function VendorCard({ vendor }: { vendor: Vendor }) {
  const plans = asList(vendor.plans);
  const sources = asList(vendor.sources).flatMap((source) => {
    const href = safeUrl(source?.url);
    const name = textOf(source?.name) || hostnameOf(href);
    return name || href ? [{ href, name: name || href }] : [];
  });
  const checkedAt = textOf(vendor.checked_at_beijing);

  return (
    <section className="offer vendor">
      <div className="vendor-head">
        <h3>{textOf(vendor.name) || "厂商"}</h3>
        <ExternalLink url={vendor.official_url} className="source">官网</ExternalLink>
      </div>
      {(sources.length > 0 || checkedAt) && <p className="source-line">
        数据来源{" "}
        {sources.length ? sources.map(({ href, name }, index) => (
          <Fragment key={index}>{index > 0 && "、"}{href ? <ExternalLink url={href}>{name}</ExternalLink> : name}</Fragment>
        )) : "未标明"}
        {checkedAt && " · 最近检查 " + beijingTime(checkedAt)}
      </p>}
      {plans.length ? <div className="plan-list">
        {plans.map((plan, index) => <PlanCard plan={plan ?? {}} key={plan?.key ?? index} />)}
      </div> : <p className="quiet-line">这次检查没有套餐记录。</p>}
    </section>
  );
}

function SaleCard({ sale }: { sale: OfficialSale }) {
  const raw = normalize(sale.status).replace(/[\s-]+/g, "_");
  const label = textOf(sale.status_label) || (sale.orderable_now === true ? "现在能下单"
    : /no_black_friday|not_this_year/.test(raw) ? "今年不办" : "预告未开卖");
  const knownKind = textOf(sale.status_kind);
  const kind = ["now", "off", "soon"].includes(knownKind) ? knownKind
    : label === "现在能下单" ? "now" : label === "今年不办" ? "off" : "soon";
  const summary = textOf(sale.summary);
  const saleHub = safeUrl(sale.sale_hub);
  const sources = asList(sale.sources).filter((source) => safeUrl(source?.url));
  const plans = asList(sale.plans);
  return (
    <article className="offer bf-card">
      <div className="offer-top">
        <div className="offer-heading">
          <span className={"status-pill " + kind}>{label}</span>
          <h3 className="offer-title">{textOf(sale.provider) || "厂商"}</h3>
        </div>
        {saleHub && <div className="offer-actions"><ExternalLink url={saleHub} className="go">活动页</ExternalLink></div>}
      </div>
      {summary && <p className="body">{summary}</p>}
      {sources.length > 0 && <p className="source-links">
        {sources.map((source, index) => <ExternalLink key={index} url={source?.url}>
          {textOf(source?.title) || "官方来源"}
        </ExternalLink>)}
      </p>}
      {plans.length > 0 && <>
        <p className="kicker block">可下单套餐</p>
        <ul className="bf-list">
          {plans.map((plan, index) => {
            const price = textOf(plan?.price);
            const specs = textOf(plan?.specs);
            return <li className="bf-plan" key={index}>
              <strong>{textOf(plan?.name) || "套餐"}</strong>
              {price && <span>{price}</span>}
              {specs && <span className="plan-config">{specs}</span>}
              <ExternalLink url={plan?.url} className="guide-link">下单</ExternalLink>
            </li>;
          })}
        </ul>
      </>}
    </article>
  );
}

function LeadCard({ lead }: { lead: Lead }) {
  const name = textOf(lead.source);
  const note = textOf(lead.note);
  const href = safeUrl(lead.url);
  return (
    <article className="lead">
      {href ? <ExternalLink url={href}>{name || "来源"}</ExternalLink> : name && <strong>{name}</strong>}
      {note && <p>{note}</p>}
    </article>
  );
}

function VpsSection({ id, title, description, children }: {
  id: string; title: string; description: string; children: ReactNode;
}) {
  return <section className="vps-section" id={id}>
    <header className="section-head"><h2>{title}</h2><p>{description}</p></header>
    {children}
  </section>;
}

function SectionLink({ id, children }: { id: string; children: string }) {
  return <a href={"#" + id} onClick={(event) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView();
  }}>{children}</a>;
}

export function VpsContent({ data, slug = "", platform, onClear }: {
  data: VpsData;
  slug?: string;
  platform?: VpsPlatform;
  onClear?: () => void;
}) {
  const view = platform ? viewVpsPlatform(data, platform) : viewVps(data, slug);
  const sample = String(data.sample).toLowerCase() === "true";
  const { filtering, free, vendors, notes, official, leads, dateNote } = view;
  const showFree = !filtering || free.length > 0;
  const showStock = !filtering || vendors.length > 0;
  const showSale = !filtering || official.length > 0 || leads.length > 0;
  const jumps = [
    showFree ? ["free", "免费方案"] : undefined,
    showStock ? ["stock", "补货监控"] : undefined,
    showSale ? ["bf", "黑五优惠"] : undefined,
  ].flatMap((link) => link ? [link] : []);
  return (
    <div className="detail-inner vps-inner">
      {sample && <p className="sample-banner" role="status">示例数据，等待首次同步</p>}
      {filtering && !view.hasMatch ? (
        <div className="empty">
          <p>{view.platform ? "此平台没有匹配的内容。" : "没有这个平台。"}</p>
          {onClear && <button type="button" className="jump-kind" onClick={onClear}>查看全部平台</button>}
        </div>
      ) : <>
        {jumps.length > 1 && <nav className="vps-jump" aria-label="本页">
          {jumps.map(([id, label]) => <SectionLink id={id} key={id}>{label}</SectionLink>)}
        </nav>}
        {showFree && <VpsSection id="free" title="免费 VPS" description="一直免费、试用额度、学生额度，以及没有完整 root 的 PaaS。">
          {free.length ? free.map((offer, index) => <FreeCard key={offer?.id ?? index} offer={offer ?? {}} />)
            : <p className="quiet-line">暂时没有免费 VPS 情报。</p>}
        </VpsSection>}
        {showStock && <VpsSection id="stock" title="补货监控"
          description={filtering ? "有货是绿色，缺货是灰色。" : "DMIT 和搬瓦工。有货是绿色，缺货是灰色。"}>
          {notes.map((note, index) => <p className="source-note" key={index}>{note}</p>)}
          {vendors.length ? vendors.map((vendor, index) => <VendorCard vendor={vendor ?? {}} key={vendor?.id ?? index} />)
            : <p className="quiet-line">暂时没有补货记录。</p>}
        </VpsSection>}
        {showSale && <VpsSection id="bf" title="黑五优惠" description="现在能下单、预告未开卖，或今年不办。可下单的套餐跟在官方来源后面。">
          {dateNote && <p className="date-note">{dateNote}</p>}
          {official.length ? official.map((entry, index) => <SaleCard sale={entry ?? {}} key={index} />)
            : !filtering && <p className="quiet-line">暂时没有官方黑五状态。</p>}
          {(leads.length > 0 || !filtering) && <section className="leads">
            <h3>第三方线索</h3><p className="disclaimer">仅线索，未经官方确认</p>
            {leads.length ? leads.map((lead, index) => <LeadCard lead={lead ?? {}} key={index} />)
              : <p className="quiet-line">这次没有单独的第三方线索。</p>}
          </section>}
        </VpsSection>}
      </>}
    </div>
  );
}
