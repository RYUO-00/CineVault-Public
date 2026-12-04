"use client";
import { useActionState } from "react";
import { accountAction } from "./actions";

export function AccountForm({ mode, next }: { mode: string; next: string }) {
  const [state, submit, pending] = useActionState(accountAction, {});
  return <form className="stacked-form" action={submit}>
    <input type="hidden" name="mode" value={mode} /><input type="hidden" name="next" value={next} />
    {mode !== "reset" && <label>Email<input name="email" type="email" required autoComplete="email" maxLength={254} /></label>}
    {mode !== "forgot" && <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={mode === "signin" ? "current-password" : "new-password"} /></label>}
    {state.error && <p role="alert" className="form-error">{state.error}</p>}
    {state.message && <p role="status" className="form-success">{state.message}</p>}
    <button className="primary-button" disabled={pending}>{pending ? "Please wait…" : { signin: "Sign in", signup: "Create account", forgot: "Send recovery link", reset: "Update password" }[mode]}</button>
  </form>;
}
