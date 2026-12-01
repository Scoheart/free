import { Tabs } from "radix-ui";
import { useLayoutEffect, useRef, useState } from "react";
import { useMobileLayout } from "../shared/ui";
import { redactSecrets } from "../shared/text";
import { findVpsPlatform, type VpsPlatform } from "./platforms";

export function VpsPlatformTabs({ platforms, slug }: { platforms: readonly VpsPlatform[]; slug: string }) {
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
  }, [platforms, slug, mobile]);

  return (
    <div className={"tab-rail" + fades} id="tab-rail">
      <Tabs.List ref={list} className="tabs" id="tabs" loop={false} aria-label="VPS 平台" onScroll={updateFades}>
        <Tabs.Trigger className="tab" value="">
          <span className="tab-name">全部平台</span>
        </Tabs.Trigger>
        {platforms.map((platform) => (
          <Tabs.Trigger className="tab" key={platform.slug} value={platform.slug} data-slug={platform.slug}>
            <span className="tab-name">{redactSecrets(platform.name)}</span>
            <span className="tab-meta"><span className="tab-count">{platform.count}</span></span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </div>
  );
}

export function VpsPlatformFilter({ platforms, slug, onSelect }: {
  platforms: readonly VpsPlatform[];
  slug: string;
  onSelect: (slug: string) => void;
}) {
  const active = findVpsPlatform(platforms, slug);
  const value = active?.slug ?? slug;
  return (
    <aside className="sidebar">
      <label className="sr" htmlFor="platform-select">选择平台</label>
      <select id="platform-select" className="platform-select" value={value}
        onChange={(event) => onSelect(event.currentTarget.value)}>
        <option value="">全部平台</option>
        {!active && slug && <option value={slug}>{slug}</option>}
        {platforms.map((platform) => (
          <option key={platform.slug} value={platform.slug}>
            {redactSecrets(platform.name) + "（" + platform.count + "）"}
          </option>
        ))}
      </select>
      <VpsPlatformTabs platforms={platforms} slug={value} />
    </aside>
  );
}
