import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin, homeFor } from "@/lib/auth";
import { LoginForm } from "./LoginForm";
import { LoginShell } from "./LoginShell";

export const metadata: Metadata = { title: "Team sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const admin = await getAdmin();
  if (admin) redirect(homeFor(admin));
  const { reset } = await searchParams;

  return (
    <LoginShell title="Welcome back" lead="Sign in to see who is coming, run the day, and keep the site up to date.">
      {reset && (
        <p className="notice notice--success admin-login__notice" role="status">
          Your password has been changed. Sign in with the new one.
        </p>
      )}
      <LoginForm />
      <p className="admin-login__foot">
        <Link href="/admin/forgot">Forgot your password?</Link>
      </p>
      <p className="admin-login__foot admin-login__foot--quiet">
        Not on the team? <Link href="/">Go to the public site</Link>
      </p>
    </LoginShell>
  );
}
