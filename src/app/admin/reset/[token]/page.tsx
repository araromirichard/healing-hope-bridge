import type { Metadata } from "next";
import Link from "next/link";
import { findReset } from "@/lib/password-reset";
import { LoginShell } from "../../login/LoginShell";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const reset = await findReset(token);

  if (!reset) {
    return (
      <LoginShell title="This link no longer works" lead="Reset links work once and for one hour. Ask for a new one and use it straight away.">
        <div className="admin-login__form">
          <Link className="button button--primary button--large" href="/admin/forgot">
            Ask for a new link
          </Link>
        </div>
      </LoginShell>
    );
  }

  return (
    <LoginShell title="Choose a new password" lead={`For ${reset.adminUser.email}. You will be signed out everywhere else.`}>
      <ResetForm token={token} />
    </LoginShell>
  );
}
