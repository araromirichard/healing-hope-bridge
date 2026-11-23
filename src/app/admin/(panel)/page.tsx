import { requireAdmin } from "@/lib/auth";

export default async function DashboardPage() {
  const admin = await requireAdmin("DESK");
  return (
    <>
      <header className="admin-head">
        <h1 className="admin-head__title">Dashboard</h1>
      </header>
      <p>Welcome, {admin.name}.</p>
    </>
  );
}
