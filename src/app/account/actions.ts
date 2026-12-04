"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { database } from "@/lib/supabase";
import { localPath } from "@/lib/paths";

export type AuthState = { error?: string; message?: string };
const credentials = z.object({ email: z.email().max(254), password: z.string().min(8).max(128) });
function origin() {
  return process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000");
}
function callback(next: string) {
  return new URL("/auth/confirm?next=" + encodeURIComponent(next), origin()).toString();
}

export async function accountAction(_: AuthState, form: FormData): Promise<AuthState> {
  const db = await database();
  if (!db) return { error: "Account services are unavailable right now." };
  const mode = form.get("mode");
  const next = localPath(form.get("next"));
  const email = form.get("email");
  const password = form.get("password");
  if (mode === "forgot") {
    const result = z.email().max(254).safeParse(email);
    if (!result.success) return { error: "Enter a valid email address." };
    const { error } = await db.auth.resetPasswordForEmail(result.data, { redirectTo: callback("/account?mode=reset") });
    return error ? { error: "Could not send a recovery email. Try again later." } : { message: "If this address has an account, you’ll receive a recovery link." };
  }
  if (mode === "reset") {
    const result = z.string().min(8).max(128).safeParse(password);
    if (!result.success) return { error: "Use a password with 8 to 128 characters." };
    const { error } = await db.auth.updateUser({ password: result.data });
    if (error) return { error: "The password reset failed. Request a fresh recovery link." };
    redirect("/settings");
  }
  const result = credentials.safeParse({ email, password });
  if (!result.success) return { error: "Enter a valid email and a password with 8 to 128 characters." };
  if (mode === "signup") {
    const { data, error } = await db.auth.signUp({ ...result.data, options: { emailRedirectTo: callback(next) } });
    if (error) return { error: "Could not create the account. Check your email and try again shortly." };
    if (data.session) redirect(next);
    return { message: "Check your email for a link to finish setting up your account." };
  }
  const { error } = await db.auth.signInWithPassword(result.data);
  if (error) return { error: error.code === "email_not_confirmed" ? "Verify your email, then sign in again." : "Sign-in failed. Check your email and password." };
  redirect(next);
}

export async function signOut(form: FormData) {
  const db = await database();
  const { error } = await db?.auth.signOut({ scope: form.get("scope") === "global" ? "global" : "local" }) ?? { error: null };
  if (error) redirect("/settings?error=signout");
  redirect("/");
}
