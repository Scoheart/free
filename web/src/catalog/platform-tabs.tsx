import { memo, useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { redactSecrets } from "../shared/text";
import { useMobileLayout } from "../shared/ui";
import { StatusDot } from "./cards";
import type { DirectoryPlatform } from "./model";
import type { ClaimStatus } from "./offers";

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

export const PlatformPicker = memo(function PlatformPicker({ groups, slug, label, onSelect }: {
  groups: readonly DirectoryPlatform[];
  slug: string;
  label: string;
  onSelect: (slug: string) => void;
}) {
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
      <PlatformTabs groups={groups} slug={slug} label={label} onSelect={onSelect} />
    </>
  );
});

export function PlatformTabs({ groups, slug, label, onSelect }: {
  groups: readonly DirectoryPlatform[];
  slug: string;
  label: string;
  onSelect: (slug: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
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
  }, [groups, slug, mobile]);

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
    let next: Element | null;
    switch (event.key) {
      case "Home": next = event.currentTarget.firstElementChild; break;
      case "End": next = event.currentTarget.lastElementChild; break;
      case mobile ? "ArrowLeft" : "ArrowUp": next = tab.previousElementSibling; break;
      case mobile ? "ArrowRight" : "ArrowDown": next = tab.nextElementSibling; break;
      default: return;
    }
    event.preventDefault();
    if (!(next instanceof HTMLButtonElement) || next.dataset.slug === undefined) return;
    next.focus({ preventScroll: true });
    if (next.dataset.slug !== slug) onSelect(next.dataset.slug);
  }

  return (
    <div ref={rail} className="tab-rail" id="tab-rail">
      <div ref={list} className="tabs" id="tabs" role="tablist" aria-label={label}
        aria-orientation={mobile ? "horizontal" : "vertical"} onClick={click} onKeyDown={keyDown}>
        <PlatformTab slug="" name="全部平台" selected={!slug} />
        {groups.map((group) => <PlatformTab key={group.slug} {...group} selected={slug === group.slug} />)}
      </div>
    </div>
  );
}
