import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { AccountForm } from "./form";
import { connected } from "@/lib/supabase";
import { localPath } from "@/lib/paths";

export const metadata = { title: "Account" };
export default async function Account({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string; error?: string }> }) {
  const params = await searchParams;
  const mode = ["signup", "forgot", "reset"].includes(params.mode || "") ? params.mode! : "signin";
  const next = localPath(params.next);
  const nextQuery = "&next=" + encodeURIComponent(next);
  const text: Record<string, [string, string]> = {
    signin: ["Welcome back", "Sign in to keep your library and watch diary in sync."],
    signup: ["Start your library", "Save movies, track episodes and keep your watch history in one place."],
    forgot: ["Recover your account", "Enter the email address you used to sign up."],
    reset: ["Set a new password", "Choose a new password for your CineVault account."],
  };
  return <div className="account-layout"><section className="auth-panel">
    <span className="brand-icon"><Clapperboard size={25} aria-hidden /></span>
    <h1>{text[mode][0]}</h1><p>{text[mode][1]}</p>
    {params.error === "expired" && <p className="form-error">This link is invalid or has expired.</p>}
    {connected() ? <AccountForm mode={mode} next={next} /> : <p className="form-error">Account services are temporarily unavailable.</p>}
    <div className="auth-links">
      {mode === "signin" ? <><Link href={"/account?mode=signup" + nextQuery}>Create an account</Link><Link href={"/account?mode=forgot" + nextQuery}>Forgot password?</Link></> : <Link href={"/account?mode=signin" + nextQuery}>Back to sign in</Link>}
    </div>
  </section></div>;
}
