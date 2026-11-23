import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="section">
        <div className="container">
          <p className="eyebrow">Page not found</p>
          <h1 className="section__title">We could not find that page.</h1>
          <p className="section__intro">It may have moved. The home page has everything about Healing &amp; Hope Bridge and the next outreach.</p>
          <p className="page-hero__actions">
            <Link className="button button--primary" href="/">
              Go to the home page
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
