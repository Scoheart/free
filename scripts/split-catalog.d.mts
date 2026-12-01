export interface CatalogDetail {
  id: string;
  item: unknown;
}

export interface SplitCatalog {
  list: unknown[];
  expired: unknown[];
  details: CatalogDetail[];
  now: number;
}

export function repoRoot(): string;
export function splitCatalog(root?: string, now?: number): SplitCatalog;
export function writeCatalog(directory: string, catalog: SplitCatalog): void;
