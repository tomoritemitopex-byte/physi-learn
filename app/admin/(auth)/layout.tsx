import { adminConfigured } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default function AdminAuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!adminConfigured()) {
    return (
      <div className="pageWrap">
        <header className="topbar">
          <a className="brand focus" href="/" aria-label="PHYSI Learn home">
            <span className="brandMark" aria-hidden="true">P</span>
            <span>PHYSI Learn</span>
          </a>
          <span className="ecosystem">Admin</span>
        </header>
        <section className="adminCard">
          <h1>Admin is not configured</h1>
          <p>
            Set <code>ADMIN_PASSWORD</code> in the server environment, then reload this page.
          </p>
        </section>
      </div>
    );
  }
  return <div data-admin="1">{children}</div>;
}
