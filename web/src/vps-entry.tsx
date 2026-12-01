import { createRoot } from "react-dom/client";
import { parseRouteHash, sectionUrl } from "./routes";
import { SiteApp } from "./site/app";
import "./shared/site.css";

const node = document.getElementById("root");
if (node) {
  const route = parseRouteHash(window.location.hash);
  if (route.page && route.page !== "vps") window.location.replace(sectionUrl(route.page, route.slug, "vps"));
  else createRoot(node).render(<SiteApp initialPage="vps" />);
}
