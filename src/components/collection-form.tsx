import { saveCollection } from "@/app/collections/actions";
import type { Collection } from "@/lib/private";

export function CollectionForm({ collection }: { collection?: Collection }) {
  return <form action={saveCollection} className="stacked-form">
    {collection && <input type="hidden" name="id" value={collection.id} />}
    <label>Name<input name="name" required maxLength={80} defaultValue={collection?.name} /></label>
    <label>Description<textarea name="description" maxLength={500} defaultValue={collection?.description} /></label>
    <label>Cover image URL<input name="cover_url" type="url" maxLength={500} placeholder="https://" defaultValue={collection?.cover_url} /></label>
    <label>Sort titles<select name="sort_order" defaultValue={collection?.sort_order || "added"}><option value="added">Recently added</option><option value="title">Title</option><option value="released">Release date</option></select></label>
    <button className="primary-button">{collection ? "Save collection" : "Create collection"}</button>
  </form>;
}

export function CollectionNotice({ notice }: { notice?: string }) {
  if (!notice) return null;
  const success = ["deleted","saved","added","removed"].includes(notice);
  const content: Record<string, string> = {
    deleted: "Collection deleted.", saved: "Collection saved.", added: "Title added.", removed: "Title removed.",
    invalid: "Check the collection details and try again.", duplicate: "A collection with this name already exists.", error: "Could not save the change.",
  };
  return <p role={success ? "status" : "alert"} className={success ? "form-success" : "form-error"}>{content[notice] || content.error}</p>;
}
