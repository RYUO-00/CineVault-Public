import { LibraryPage } from "@/components/library-page";
export const metadata = { title: "My library" };
export default function Library({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <LibraryPage searchParams={searchParams} />;
}
