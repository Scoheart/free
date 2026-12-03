import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useMobileLayout } from "../shared/ui";

export function SearchControl({ query, onFocus, onQuery }: {
  query: string;
  onFocus: () => void;
  onQuery: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const hasQuery = Boolean(query.trim());
  const mobile = useMobileLayout();

  function open() {
    flushSync(() => setExpanded(true));
    input.current?.focus();
  }

  function close() {
    flushSync(() => setExpanded(false));
    toggle.current?.focus();
  }

  return (
    <div className="search-wrap" data-expanded={expanded} data-filtered={hasQuery}>
      <button type="button" className="search-toggle" ref={toggle}
        aria-label={hasQuery ? "编辑搜索" : "打开搜索"} aria-expanded={expanded} aria-controls="catalog-search"
        onClick={open}>
        <span className="search-icon" aria-hidden="true" />
      </button>
      <div className="search-field" id="catalog-search" role="search">
        <label className="sr" htmlFor="q">搜索平台或活动</label>
        <input ref={input} id="q" type="search" placeholder="搜索平台、模型或条款" value={query}
          autoComplete="off" spellCheck={false} onFocus={onFocus} onChange={(event) => onQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && expanded && mobile) {
              event.preventDefault();
              close();
            }
          }} />
        <button type="button" className="search-close" onClick={close} aria-label="收起搜索">×</button>
      </div>
    </div>
  );
}
