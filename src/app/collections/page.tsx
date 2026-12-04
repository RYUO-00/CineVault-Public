import Link from "next/link";
import Image from "next/image";
import { FolderClosed } from "lucide-react";
import { CollectionForm, CollectionNotice } from "@/components/collection-form";
import { requireIdentity, type Collection } from "@/lib/private";

export const metadata = { title: "Collections" };
export default async function Collections({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const [{ db, userId }, { notice }] = await Promise.all([requireIdentity("/collections"), searchParams]);
  const { data, error } = await db.from("collections").select("*").eq("user_id", userId).order("name").limit(100);
  if (error) throw new Error("Could not load collections.");
  return <div className="page-stack"><header className="page-heading"><h1>Collections</h1><p>Group titles into personal shelves.</p></header>
    <CollectionNotice notice={notice} />
    {data?.length ? <div className="collection-grid">{(data as Collection[]).map(item => <Link href={"/collections/" + item.id} key={item.id} className="collection-card panel">
      <div className="collection-cover">{item.cover_url.startsWith("https://") ? <Image src={item.cover_url} fill sizes="330px" alt="" unoptimized /> : <FolderClosed size={31} />}</div>
      <h2>{item.name}</h2>{item.description && <p>{item.description}</p>}</Link>)}</div> :
      <div className="empty-state"><FolderClosed size={29} /><h2>No collections yet</h2><p>Create a collection, then add titles from your library or a title page.</p></div>}
    <section className="panel content-section"><h2>New collection</h2><CollectionForm /></section>
  </div>;
}
