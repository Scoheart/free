import { memo, useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { redactSecrets } from "../shared/text";
import { useMobileLayout } from "../shared/ui";
import { StatusDot } from "./cards";
import type { DirectoryPlatform } from "./model";
import type { ClaimStatus } from "./offers";

const prerenderedPlatforms = 32;

export const catalogPanelId = "catalog-panel";
export const platformTabId = (slug: string) => "platform-tab-" + (slug || ":all");

const PlatformTab = memo(function PlatformTab({ slug, name, count, status, selected }: {
  slug: string;
  name: string;
  count?: number;
  status?: ClaimStatus;
  selected: boolean;
}) {
  return (
    <button className="tab" type="button" role="tab" id={platformTabId(slug)}
      data-slug={slug} aria-controls={catalogPanelId} aria-selected={selected} tabIndex={selected ? 0 : -1}>
      <span className="tab-name">{redactSecrets(name)}</span>
      {count !== undefined && (
        <span className="tab-meta"><span className="tab-count">{count}</span><StatusDot status={status ?? ""} /></span>
      )}
    </button>
  );
});

interface PlatformTabsProps {
  groups: readonly DirectoryPlatform[];
  slug: string;
  label: string;
  onSelect: (slug: string) => void;
  preview?: boolean;
}

export const PlatformPicker = memo(function PlatformPicker(props: PlatformTabsProps) {
  const { groups, slug, onSelect } = props;
  const options = useMemo(() => groups.map(({ slug, name, count, status }) => {
    const badge = status === "success" ? "● " : status === "needs-user" ? "◐ " : status === "failed" ? "○ " : "";
    return <option key={slug} value={slug}>{badge + redactSecrets(name) + "（" + count + "）"}</option>;
  }), [groups]);

  return (
    <>
      <label className="sr" htmlFor="platform-select">选择平台</label>
      <select id="platform-select" className="platform-select" value={slug}
        onChange={(event) => onSelect(event.currentTarget.value)}>
        <option value="">全部平台</option>
        {options}
      </select>
      <PlatformTabs {...props} />
    </>
  );
});

export function PlatformTabs({ groups, slug, label, onSelect, preview }: PlatformTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | undefined>(undefined);
  const shown = preview ? prerenderedPlatforms : groups.length;
  const mobile = useMobileLayout();

  useEffect(() => {
    const tabs = list.current;
    const container = rail.current;
    if (!tabs || !container) return;
    let frame = 0;
    const update = () => {
      const max = tabs.scrollWidth - tabs.clientWidth;
      const left = max > 8 && tabs.scrollLeft > 6;
      const right = max > 8 && tabs.scrollLeft < max - 6;
      container.classList.toggle("can-left", left);
      container.classList.toggle("can-right", right);
    };
    const updateOnScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const reveal = () => {
      const selected = document.getElementById(platformTabId(slug));
      if (selected) {
        if (pendingFocus.current === slug) {
          selected.focus({ preventScroll: true });
          pendingFocus.current = undefined;
        }
        const button = selected.getBoundingClientRect();
        const rail = tabs.getBoundingClientRect();
        if (mobile && (button.left < rail.left || button.right > rail.right)) {
          tabs.scrollLeft += button.left - rail.left - 28;
        } else if (!mobile && button.top < rail.top) {
          tabs.scrollTop -= rail.top - button.top;
        } else if (!mobile && button.bottom > rail.bottom) {
          tabs.scrollTop += button.bottom - rail.bottom;
        }
      }
      if (mobile) update();
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(tabs);
    if (mobile) tabs.addEventListener("scroll", updateOnScroll, { passive: true });
    return () => {
      observer.disconnect();
      tabs.removeEventListener("scroll", updateOnScroll);
      cancelAnimationFrame(frame);
    };
  }, [groups, slug, mobile, shown]);

  function getTab(target: EventTarget | null) {
    return target instanceof Element ? target.closest<HTMLButtonElement>("button[data-slug]") : null;
  }

  function click(event: MouseEvent<HTMLDivElement>) {
    const tab = getTab(event.target);
    if (tab?.dataset.slug !== undefined && tab.dataset.slug !== slug) onSelect(tab.dataset.slug);
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tab = getTab(event.target);
    if (!tab) return;
    const index = groups.findIndex((group) => group.slug === tab.dataset.slug) + 1;
    let next: number;
    switch (event.key) {
      case "Home": next = 0; break;
      case "End": next = groups.length; break;
      case mobile ? "ArrowLeft" : "ArrowUp": next = index - 1; break;
      case mobile ? "ArrowRight" : "ArrowDown": next = index + 1; break;
      default: return;
    }
    event.preventDefault();
    const nextSlug = next === 0 ? "" : groups[next - 1]?.slug;
    if (nextSlug === undefined) return;
    const target = document.getElementById(platformTabId(nextSlug));
    if (target) target.focus({ preventScroll: true });
    else pendingFocus.current = nextSlug;
    if (nextSlug !== slug) onSelect(nextSlug);
  }

  return (
    <div ref={rail} className="tab-rail" id="tab-rail">
      <div ref={list} className="tabs" id="tabs" role="tablist" aria-label={label}
        aria-orientation={mobile ? "horizontal" : "vertical"} onClick={click} onKeyDown={keyDown}>
        <PlatformTab slug="" name="全部平台" selected={!slug} />
        {groups.slice(0, shown).map((group) => <PlatformTab key={group.slug} {...group} selected={slug === group.slug} />)}
      </div>
    </div>
  );
}
