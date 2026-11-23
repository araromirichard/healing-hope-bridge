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
      <Image className="brand__hhb" src="/hhb-logo.png" alt="Healing & Hope Bridge: a mega medical outreach" width={1048} height={447} sizes="140px" priority={!footer} />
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
