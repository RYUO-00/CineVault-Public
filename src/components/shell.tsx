"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bookmark, Clapperboard, Compass, House, LibraryBig, Menu, Search, UserRound, X } from "lucide-react";
import { mediaCategories } from "@/lib/media";

const SearchDialog = dynamic(() => import("./search-dialog").then(module => module.SearchDialog), { ssr: false });
const shortcuts = [
  { href: "/", label: "Home", Icon: House },
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/library", label: "Library", Icon: LibraryBig },
  { href: "/watchlist", label: "Watchlist", Icon: Bookmark },
];
const secondary = [
  ["/library?favorite=1", "Favorites"], ["/diary", "Diary"], ["/collections", "Collections"],
  ["/stats", "Statistics"], ["/settings", "Settings"], ["/import", "Import & export"], ["/about", "About & credits"],
];

export function Brand() {
  return <Link href="/" className="archive-brand" aria-label="CineVault home"><Clapperboard size={24} strokeWidth={1.7} aria-hidden /><span>CineVault</span></Link>;
}

export function Shell({ children, signedIn, name }: { children: ReactNode; signedIn: boolean; name?: string | null }) {
  const pathname = usePathname();
  const [search, setSearch] = useState(false);
  const more = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.documentElement.classList.add("js");
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        more.current?.close();
        setSearch(open => !open);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  return <div className="archive-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="archive-header">
      <div className="archive-masthead">
        <Brand />
        <nav className="archive-utility" aria-label="Main navigation">
          {shortcuts.slice(1).map(({ href, label }) => <Link key={href} aria-current={pathname === href ? "page" : undefined} href={href}>{label}</Link>)}
        </nav>
        <div className="archive-buttons">
          <button className="icon-button" onClick={() => setSearch(true)} aria-label="Search movies and TV"><Search size={19} /></button>
          <Link className="icon-button account-link" href={signedIn ? "/settings" : "/account"} aria-label={signedIn ? name || "Account" : "Sign in"}><UserRound size={18} /><span>{signedIn ? name || "Account" : "Sign in"}</span></Link>
          <button className="icon-button archive-menu" onClick={() => more.current?.showModal()} aria-label="Open menu"><Menu size={21} /></button>
        </div>
      </div>
      <nav className="archive-catalog" aria-label="Media destinations">
        {mediaCategories.map(({ key, label }) => <Link key={key} href={"/browse/" + key} aria-current={pathname === "/browse/" + key ? "page" : undefined}>{label}<ArrowUpRight size={13} aria-hidden /></Link>)}
      </nav>
    </header>
    <main id="main-content" className="main-content">{children}</main>
    <nav className="archive-bottom" aria-label="Mobile navigation">
      {shortcuts.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}><Icon size={19} aria-hidden /><span>{label}</span></Link>)}
      <button onClick={() => more.current?.showModal()}><Menu size={19} aria-hidden /><span>More</span></button>
    </nav>
    <dialog className="archive-sheet" aria-label="More destinations" ref={more} onClick={event => { if (event.target === event.currentTarget) more.current?.close(); }}>
      <div className="archive-sheet-content">
        <div className="section-heading"><h2>Your archive</h2><button className="icon-button" aria-label="Close menu" onClick={() => more.current?.close()}><X size={20} /></button></div>
        <nav aria-label="Personal navigation">{secondary.map(([href, label]) => <Link key={href} href={href} onClick={() => more.current?.close()}>{label}<ArrowUpRight size={15} /></Link>)}</nav>
      </div>
    </dialog>
    {search && <SearchDialog open={search} setOpen={setSearch} signedIn={signedIn} />}
  </div>;
}
