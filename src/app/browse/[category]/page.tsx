import { notFound } from "next/navigation";
import { Catalog } from "@/components/catalog";
import { parseCategory } from "@/lib/media";

export default async function MediaDestination({ params, searchParams }: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const category = parseCategory((await params).category);
  if (!category) notFound();
  return <Catalog searchParams={searchParams} category={category} />;
}
