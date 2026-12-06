import { useState } from "react";
import { redactSecrets } from "../shared/text";
import type { Offer } from "./offers";
import { findSharedOfferModels, loadSharedModelProviders } from "./shared-model-providers";

export function SharedModelDetails({ offer }: { offer: Offer }) {
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [reference, setReference] = useState<ReturnType<typeof findSharedOfferModels>>(null);

  function load() {
    if (state === "loading" || state === "ready") return;
    setState("loading");
    void loadSharedModelProviders().then((catalog) => {
      setReference(findSharedOfferModels(catalog, offer));
      setState("ready");
    }, () => setState("error"));
  }

  return (
    <details className="block" onToggle={(event) => {
      if (event.currentTarget.open && state === "idle") load();
    }}>
      <summary>共享模型目录</summary>
      {state === "loading" && <p role="status">正在加载目录…</p>}
      {state === "error" && <button type="button" className="guide-load" onClick={load}>目录加载失败，重试</button>}
      {state === "ready" && (reference
        ? <>
          <p>{redactSecrets(reference.name)} · <code>{redactSecrets(reference.id)}</code></p>
          {reference.models.length > 0
            ? <ul>{reference.models.map((model) => (
              <li key={model.id}>{redactSecrets(model.name)} · <code>{redactSecrets(model.id)}</code></li>
            ))}</ul>
            : <p>此活动暂无已匹配的模型 ID。</p>}
        </>
        : <p>此活动暂无已匹配的供应商。</p>)}
    </details>
  );
}
