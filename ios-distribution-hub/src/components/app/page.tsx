import type { ReactNode } from "react";

export function PageHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-0.5 break-words text-sm">{value || "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Previous/next links driven by ?page=. */
export function Pager({ page, hasMore, path, query = {} }: { page: number; hasMore: boolean; path: string; query?: Record<string, string> }) {
  if (page === 1 && !hasMore) return null;
  const href = (n: number) => `${path}?${new URLSearchParams({ ...query, page: String(n) })}`;
  const link = "rounded-md border border-border-strong px-3 py-1.5 text-sm hover:bg-raised";
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between">
      {page > 1 ? <a className={link} href={href(page - 1)}>Previous</a> : <span />}
      <span className="text-sm text-muted">Page {page}</span>
      {hasMore ? <a className={link} href={href(page + 1)}>Next</a> : <span />}
    </nav>
  );
}

export const PAGE_SIZE = 25;
/** Range for a page, one row longer than shown so we know whether another page exists. */
export function pageRange(param: string | string[] | undefined) {
  const page = Math.max(1, Math.min(10_000, Number(param) || 1));
  const from = (page - 1) * PAGE_SIZE;
  return { page, from, to: from + PAGE_SIZE };
}
