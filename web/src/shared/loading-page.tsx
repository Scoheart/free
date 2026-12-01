import type { Section } from "../routes";
import { PageFooter, PageHeader } from "./ui";

export function LoadingPage({ page, failed }: { page: Section; failed?: boolean }) {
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
