import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CollectionForm, CollectionNotice } from "@/components/collection-form";
import { Poster } from "@/components/poster";
import { requireIdentity, type Collection } from "@/lib/private";
import { mediaKey, type Title } from "@/lib/media";
import { changeCollection } from "../actions";

export const metadata = { title: "Collection" };
export default async function CollectionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; page?: string }> }) {
  const [{ id }, { notice, page }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const path = "/collections/" + id;
  const { db, userId } = await requireIdentity(path);
  const { data, error } = await db.from("collections").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Could not load this collection.");
  if (!data) notFound();
  const collection = data as Collection;
  const number = typeof page === "string" && /^\d+$/.test(page) ? Math.min(10000, Math.max(1, Number(page))) : 1;
  const field = collection.sort_order === "title" ? "media->>title" : collection.sort_order === "released" ? "media->>date" : "created_at";
  const [items, library] = await Promise.all([
    db.from("collection_items").select("media", { count: "exact" }).eq("user_id", userId).eq("collection_id", id)
      .order(field, { ascending: collection.sort_order === "title" }).order("tmdb_id").order("media_type").range((number - 1) * 36, number * 36 - 1),
    db.from("library").select("title,media_type,tmdb_id").eq("user_id", userId).order("title").limit(200),
  ]);
  if (items.error || library.error) throw new Error("Could not load collection items.");
  return <div className="page-stack"><header className="page-heading"><Link className="text-link" href="/collections">All collections</Link><h1>{collection.name}</h1>{collection.description && <p>{collection.description}</p>}</header>
    <CollectionNotice notice={notice} />
    {library.data?.length ? <form action={changeCollection} className="filter-form">
      <input type="hidden" name="id" value={id} />
      <label>Add from your library<select name="media" defaultValue="" required><option value="" disabled>Choose a title</option>{library.data.map(item => <option key={item.media_type + ":" + item.tmdb_id} value={item.media_type + ":" + item.tmdb_id}>{item.title}</option>)}</select></label>
      <button className="primary-button" name="operation" value="add">Add title</button>
    </form> : null}
    {items.data?.length ? <div className="poster-grid">{items.data.map(({ media }: { media: Title }) => <div className="library-tile" key={mediaKey(media)}><Poster title={media} /><form action={changeCollection}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="media" value={mediaKey(media)} /><button className="quiet-button" name="operation" value="remove">Remove title</button>
    </form></div>)}</div> : <div className="empty-state"><h2>This collection is empty</h2><Link href="/discover" className="secondary-button">Find a title</Link></div>}
    {(items.count || 0) > 36 && <nav className="pagination" aria-label="Collection pages">{number > 1 && <Link className="secondary-button" href={path + "?page=" + (number - 1)}>Previous</Link>}<span>Page {number}</span>{number * 36 < (items.count || 0) && <Link className="secondary-button" href={path + "?page=" + (number + 1)}>Next</Link>}</nav>}
    <details className="panel details-row"><summary>Edit collection</summary><CollectionForm collection={collection} /></details>
    <details className="panel details-row"><summary className="destructive">Delete collection</summary><form action={changeCollection} className="stacked-form">
      <input type="hidden" name="id" value={id} /><label className="checkbox-label"><input required type="checkbox" name="confirm" />Delete “{collection.name}” and its memberships</label><button className="secondary-button destructive" name="operation" value="delete">Delete collection</button>
    </form></details>
  </div>;
}
