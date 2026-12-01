import { createContext, type MouseEvent } from "react";
import type { Section } from "../routes";

export type NavigationMode = "push" | "replace" | "pop";

export interface SiteNavigation {
  navigate: (url: URL, mode: NavigationMode) => boolean;
  pending?: Section;
  retry?: () => void;
}

export const SiteNavigationContext = createContext<SiteNavigation | null>(null);

export function followSection(event: MouseEvent<HTMLAnchorElement>, navigation: SiteNavigation | null) {
  if (!navigation || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (navigation.navigate(new URL(event.currentTarget.href), "push")) event.preventDefault();
}
