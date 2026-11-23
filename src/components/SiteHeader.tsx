import { Brand } from "./Brand";
import { SiteNav } from "./SiteNav";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Brand />
        <SiteNav />
      </div>
    </header>
  );
}
