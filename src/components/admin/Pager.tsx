import Link from "next/link";

/** The page number asked for in the address, at least 1. */
export const pageFrom = (value: string | string[] | undefined) => Math.max(1, Math.floor(Number(Array.isArray(value) ? value[0] : value)) || 1);

/** skip and take for a page of `size` rows. A page past the end shows the last one. */
export function slice(page: number, total: number, size: number) {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  return { page: current, pages, skip: (current - 1) * size, take: size };
}

/**
 * Previous / Next links under a long table, keeping the rest of the address
 * (filters, search, the outreach chosen). `param` names this table's page
 * number, so two tables on one page can be paged separately.
 */
export function Pager({
  path,
  params,
  page,
  total,
  size,
  param = "page",
  anchor,
}: {
  path: string;
  params: Record<string, string | string[] | undefined>;
  page: number;
  total: number;
  size: number;
  param?: string;
  anchor?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const href = (n: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      // One-off notices (saved, error…) are not carried to the next page.
      if (key === param || ["saved", "error", "added", "denied", "note", "sent"].includes(key) || value === undefined) continue;
      query.set(key, Array.isArray(value) ? value[0] : value);
    }
    if (n > 1) query.set(param, String(n));
    const search = query.toString();
    return `${path}${search ? `?${search}` : ""}${anchor ? `#${anchor}` : ""}`;
  };
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, total);

  return (
    <nav className="admin-pager" aria-label="Pages">
      {page > 1 ? (
        <Link className="admin-button" href={href(page - 1)} rel="prev">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span>
        Page {page} of {pages} · {first}–{last} of {total}
      </span>
      {page < pages ? (
        <Link className="admin-button" href={href(page + 1)} rel="next">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
