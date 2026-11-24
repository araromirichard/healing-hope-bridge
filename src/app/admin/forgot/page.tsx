import type { Metadata } from "next";
import Link from "next/link";
import { LoginShell } from "../login/LoginShell";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Forgot your password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <LoginShell title="Forgot your password?" lead="Enter the email you sign in with and we will send you a link to choose a new one.">
      <ForgotForm />
      <p className="admin-login__foot">
        Remembered it? <Link href="/admin/login">Back to sign in</Link>
      </p>
    </LoginShell>
  );
}
