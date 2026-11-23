"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV_LINKS } from "@/lib/site";

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the mobile menu after navigating.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <button className="nav-toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen((v) => !v)}>
        <span className="nav-toggle__bar" />
        <span className="nav-toggle__bar" />
        <span className="nav-toggle__bar" />
        <span className="visually-hidden">Menu</span>
      </button>
      <nav className={open ? "site-nav site-nav--open" : "site-nav"} id="site-nav" aria-label="Main">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            className={pathname.startsWith(link.href) ? "site-nav__link site-nav__link--current" : "site-nav__link"}
            href={link.href}
            aria-current={pathname === link.href ? "page" : undefined}
          >
            {link.label}
          </Link>
        ))}
        <Link className="button button--primary site-nav__cta" href="/get-involved">
          Get involved
        </Link>
      </nav>
    </>
  );
}
