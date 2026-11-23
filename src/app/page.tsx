import { SiteHeader } from "@/components/SiteHeader";

// Placeholder until the public site lands (feat/public-site).
export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="section">
        <div className="container">
          <p className="eyebrow">Healing &amp; Hope Bridge</p>
          <h1 className="section__title">A bridge to healing &amp; hope.</h1>
        </div>
      </main>
    </>
  );
}
