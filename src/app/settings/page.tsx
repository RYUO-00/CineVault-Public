import Link from "next/link";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { PasswordField } from "@/components/password-field";
import { requireIdentity } from "@/lib/private";
import { signOut } from "../account/actions";
import { deleteAccount, saveProfile } from "./actions";

export const metadata = { title: "Settings" };
export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const [{ db, userId, email }, { saved, error }] = await Promise.all([requireIdentity("/settings"), searchParams]);
  const { data, error: loadError } = await db.from("profiles").select("*").eq("user_id", userId).maybeSingle();
  if (loadError) throw new Error("Could not load account preferences.");
  return <div className="page-stack"><header className="page-heading"><h1>Settings</h1><p>Manage your account, library and preferences.</p></header>
    {saved && <p className="form-success" role="status">Preferences saved.</p>}{error && <p className="form-error" role="alert">{error === "delete" ? "Could not delete this account. Confirm the phrase and verify your password." : error === "signout" ? "Could not sign out. Try again." : "Could not save your preferences. Check the fields and try again."}</p>}
    <section className="panel content-section">
      <div className="profile-heading"><span className="profile-avatar">{data?.avatar_url?.startsWith("https://") ? <Image src={data.avatar_url} fill sizes="50px" unoptimized alt="" /> : <UserRound size={23} />}</span>
        <div><h2>Profile and preferences</h2><p>{email}</p></div></div>
      <form className="stacked-form settings-form" action={saveProfile}>
        <label>Display name<input name="display_name" maxLength={60} defaultValue={data?.display_name || ""} /></label>
        <label>Avatar image URL<input name="avatar_url" type="url" maxLength={500} defaultValue={data?.avatar_url || ""} placeholder="https://" /></label>
        <label>Appearance<select name="appearance" defaultValue={data?.appearance || "dark"}><option value="dark">Dark</option><option value="dim">Dim</option></select></label>
        <label>Preferred content language<select name="language" defaultValue={data?.language || "en"}>{[["en","English"],["hi","Hindi"],["ta","Tamil"],["te","Telugu"],["ml","Malayalam"],["ko","Korean"],["ja","Japanese"],["fr","French"],["es","Spanish"],["zh","Chinese"]].map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label>
        <label>Region code<input name="region" required pattern="[A-Z]{2}" maxLength={2} defaultValue={data?.region || "IN"} /></label>
        <label>Default library view<select name="library_view" defaultValue={data?.library_view || "grid"}><option value="grid">Poster grid</option><option value="list">Compact list</option></select></label>
        <label>Default library sort<select name="library_sort" defaultValue={data?.library_sort || "added"}>{[["added","Recently added"],["title","Title"],["rating","Personal rating"],["released","Release date"],["watched","Recently watched"],["community","TMDB rating"],["runtime","Runtime"],["status","Completion status"]].map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select></label>
        <label>Default library density<select name="library_density" defaultValue={data?.library_density || "comfortable"}><option value="comfortable">Comfortable</option><option value="dense">Dense</option></select></label>
        <button className="primary-button">Save preferences</button>
      </form>
    </section>
    <section className="panel content-section"><h2>Import and export</h2><p>Review a title list or download a portable copy of your library and diary.</p>
      <div className="action-row"><Link href="/import" className="primary-button">Import titles</Link><a className="secondary-button" href="/api/export?format=json">Download JSON</a><a className="secondary-button" href="/api/export?format=csv&data=library">Library CSV</a><a className="secondary-button" href="/api/export?format=csv&data=diary">Diary CSV</a></div>
    </section>
    <section className="panel content-section"><h2>Privacy and sessions</h2><p>Only you can access your library, collections, notes and watch diary.</p>
      <div className="action-row"><form action={signOut}><button className="secondary-button">Sign out</button></form><form action={signOut}><button className="secondary-button" name="scope" value="global">Sign out everywhere</button></form></div>
      <details className="details-row"><summary className="destructive">Delete account</summary>
        <p>This permanently deletes your account, library, collections and diary.</p>
        <form className="stacked-form" action={deleteAccount}><PasswordField label="Current password" autoComplete="current-password" /><label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off" /></label><button className="secondary-button destructive">Permanently delete account</button></form>
      </details>
    </section>
  </div>;
}
