"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { MIN_PASSWORD_LENGTH, completePasswordReset, requestPasswordReset } from "@/lib/password-reset";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

export type ResetState = { message?: string; done?: boolean; email?: string };

const SAME_ANSWER = "If that email has a team login, a link to choose a new password is on its way. It works for one hour.";

export async function requestReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { message: "Enter the email address you sign in with.", email };

  // Five requests per address and per email every fifteen minutes.
  const ip = await clientIp();
  if (isRateLimited(`reset-ip:${ip}`, 5, 15 * 60 * 1000) || isRateLimited(`reset-email:${email}`, 5, 15 * 60 * 1000)) {
    return { message: "Too many requests. Please wait fifteen minutes and try again.", email };
  }

  await requestPasswordReset(email);
  // The same answer whether or not the login exists.
  return { done: true, message: SAME_ANSWER };
}

export async function chooseNewPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const again = String(form.get("again") ?? "");

  if (password.length < MIN_PASSWORD_LENGTH) return { message: `Passwords need at least ${MIN_PASSWORD_LENGTH} characters.` };
  if (password.length > 200) return { message: "That password is too long." };
  if (password !== again) return { message: "The two passwords do not match." };

  if (!(await completePasswordReset(token, password))) return { message: "This link has expired or has already been used. Ask for a new one." };
  redirect("/admin/login?reset=1");
}
