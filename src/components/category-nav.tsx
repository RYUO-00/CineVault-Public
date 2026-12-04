import Link from "next/link";
import { mediaCategories, type MediaCategory } from "@/lib/media";

export function CategoryNav({ value, href, all = false }: { value: MediaCategory | ""; href: (category: MediaCategory | "") => string; all?: boolean }) {
  const options = all ? [{ key: "" as const, label: "All media" }, ...mediaCategories] : mediaCategories;
  return <nav className="archive-tabs" aria-label="Filter by media">
    {options.map(({ key, label }) => <Link key={key} href={href(key)} aria-current={value === key ? "page" : undefined}>{label}</Link>)}
  </nav>;
}
