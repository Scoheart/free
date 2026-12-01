import { parseRouteHash, sectionUrl } from "./routes";
import "./shared/site.css";

const { page, slug } = parseRouteHash(window.location.hash);
window.location.replace(sectionUrl(page || "provider", slug, "home"));
