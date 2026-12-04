import { LibraryPage } from "@/components/library-page";
export const metadata = { title: "Watchlist" };
export default function Watchlist({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <LibraryPage searchParams={searchParams} watchlist />;
}
