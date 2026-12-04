import { Catalog } from "@/components/catalog";
export const metadata = { title: "Discover" };
export default function DiscoverPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Catalog searchParams={searchParams} />;
}
