import { createRoot } from "react-dom/client";
import { loadVpsDirectory, loadVpsPlatform, loadVpsSections } from "./feeds";
import { parseRouteHash, sectionUrl } from "./routes";
import { LoadingPage } from "./shared/loading-page";
import "./shared/site.css";
import { VpsPage } from "./vps/page";

async function mount(node: HTMLElement) {
  const route = parseRouteHash(window.location.hash);
  if (route.page && route.page !== "vps") {
    window.location.replace(sectionUrl(route.page, route.slug, "vps"));
    return;
  }
  const root = createRoot(node);
  root.render(<LoadingPage page="vps" />);
  try {
    const directory = await loadVpsDirectory();
    root.render(<VpsPage directory={directory} loadSections={loadVpsSections} loadPlatform={loadVpsPlatform} />);
  } catch {
    root.render(<LoadingPage page="vps" failed />);
  }
}

const node = document.getElementById("root");
if (node) void mount(node);
