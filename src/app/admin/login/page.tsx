import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Team sign in", robots: { index: false } };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="admin-login">
      <div className="admin-login__card">
        <Brand />
        <h1 className="admin-login__title">Team sign in</h1>
        <p className="admin-login__lead">For the Healing &amp; Hope Bridge outreach team.</p>
        <LoginForm />
      </div>
    </main>
  );
}
