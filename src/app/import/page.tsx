import Link from "next/link";
import { ImportReview } from "./review";
import { requireIdentity } from "@/lib/private";

export const metadata = { title: "Import titles" };
export default async function ImportPage() {
  await requireIdentity("/import");
  return <div className="page-stack"><header className="page-heading"><Link href="/settings" className="text-link">Settings</Link><h1>Import titles</h1><p>Upload a CSV, JSON, text list or Word document and review the matches before saving.</p></header>
    <ImportReview />
  </div>;
}
