import Link from "next/link";

/** Horizontal bars. A row may carry a link to the people it counts. */
export function Bars({ rows }: { rows: ([string, number] | [string, number, string | undefined])[] }) {
  const max = Math.max(1, ...rows.map(([, count]) => count));
  if (rows.length === 0) return <p className="admin-table__muted">Nothing yet.</p>;
  return (
    <div className="admin-bars">
      {rows.map(([label, count, href]) => (
        <div className="admin-bars__row" key={label}>
          {href ? (
            <Link className="admin-bars__label admin-bars__label--link" href={href}>
              {label}
            </Link>
          ) : (
            <span className="admin-bars__label">{label}</span>
          )}
          <span className="admin-bars__track">
            <span className="admin-bars__fill" style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className="admin-bars__count">{count}</span>
        </div>
      ))}
    </div>
  );
}
