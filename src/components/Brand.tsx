import Image from "next/image";
import Link from "next/link";

/** The two logos, always shown side by side: Living Springs and Healing & Hope Bridge. */
export function Brand({ footer = false, href = "/" }: { footer?: boolean; href?: string | null }) {
  const content = (
    <>
      <span className="brand__church">
        <Image src="/church-logo.png" alt="Church of God Mission Int'l, Living Springs" width={56} height={56} priority={!footer} />
      </span>
      <span className="brand__divider" aria-hidden="true" />
      <span className="brand__wordmark" aria-hidden={href ? "true" : undefined}>
        Healing<span className="brand__amp">&amp;</span>
        <br />
        Hope
        <br />
        Bridge
      </span>
    </>
  );
  const className = footer ? "brand brand--footer" : "brand";
  if (!href) return <div className={className}>{content}</div>;
  return (
    <Link className={className} href={href} aria-label="Healing & Hope Bridge, an outreach of Church of God Mission Int'l, Living Springs. Home">
      {content}
    </Link>
  );
}
