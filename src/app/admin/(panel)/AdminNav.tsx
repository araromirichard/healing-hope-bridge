"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));
  return (
    <nav className="admin__nav" aria-label="Dashboard">
      {links.map((link) => (
        <Link key={link.href} className={isCurrent(link.href) ? "admin__nav-link admin__nav-link--current" : "admin__nav-link"} href={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
