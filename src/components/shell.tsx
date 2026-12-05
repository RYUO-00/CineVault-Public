"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bookmark, ChartNoAxesColumn, Compass, Film, FolderClosed, Heart, History, House, LibraryBig, Menu, PanelLeft, Search, Settings, Sparkles, Tv, UserRound, X } from "lucide-react";

const SearchDialog = dynamic(() => import("./search-dialog").then(module => module.SearchDialog), { ssr: false });
const shortcuts = [
  { href: "/", label: "Home", Icon: House },
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/library", label: "Library", Icon: LibraryBig },
  { href: "/watchlist", label: "Watchlist", Icon: Bookmark },
];
const categories = [
  { href: "/browse/movie", label: "Movies", Icon: Film },
  { href: "/browse/tv", label: "TV Series", Icon: Tv },
  { href: "/browse/anime", label: "Anime", Icon: Sparkles },
];
const secondary = [
  { href: "/library?favorite=1", label: "Favorites", Icon: Heart },
  { href: "/diary", label: "Diary", Icon: History },
  { href: "/collections", label: "Collections", Icon: FolderClosed },
  { href: "/stats", label: "Statistics", Icon: ChartNoAxesColumn },
];

export function Brand() {
  return <Link href="/" className="archive-brand" aria-label="CineVault home"><Image src="/brand-mark.svg" width={40} height={40} alt="" unoptimized /><span>CineVault</span></Link>;
}

export function Shell({ children, signedIn, name }: { children: ReactNode; signedIn: boolean; name?: string | null }) {
  const pathname = usePathname();
  const [search, setSearch] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const more = useRef<HTMLDialogElement>(null);
  const searchTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    document.documentElement.classList.add("js");
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        more.current?.close();
        searchTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setSearch(open => !open);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function openSearch(trigger: HTMLElement) {
    searchTrigger.current = trigger;
    setSearch(true);
  }
  function closeSearch(open: boolean) {
    setSearch(open);
    if (!open) requestAnimationFrame(() => searchTrigger.current?.focus());
  }
  const navLink = ({ href, label, Icon }: typeof shortcuts[number]) => <Link key={href} href={href} aria-label={label} title={label} data-destination={label}
    aria-current={href === "/" ? pathname === href ? "page" : undefined : pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
    prefetch={false}><Icon size={19} strokeWidth={1.75} aria-hidden /><span>{label}</span></Link>;

  return <div className="cinema-shell" data-rail={collapsed === null ? "auto" : collapsed ? "compact" : "expanded"}>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className="cinema-rail">
      <div className="rail-brand"><Brand /><button type="button" className="icon-button rail-toggle" aria-label="Toggle compact sidebar" aria-pressed={collapsed ?? undefined}
        onClick={() => setCollapsed(value => !(value ?? window.matchMedia("(max-width: 980px)").matches))}><PanelLeft size={17} /></button></div>
      <button className="rail-search" onClick={event => openSearch(event.currentTarget)} aria-label="Search movies and TV"><Search size={18} /><span>Search</span><kbd>Ctrl K</kbd></button>
      <nav aria-label="Main navigation">
        <div className="rail-group">{shortcuts.slice(0, 2).map(navLink)}</div>
        <div className="rail-group" aria-label="Browse media"><p>Browse</p>{categories.map(navLink)}</div>
        <div className="rail-group" aria-label="Personal library"><p>Personal</p>{shortcuts.slice(2).map(navLink)}{secondary.map(navLink)}</div>
      </nav>
      <div className="rail-account">
        <Link href={signedIn ? "/settings" : "/account"} aria-label={signedIn ? name || "Account" : "Sign in"}><span className="account-avatar"><UserRound size={17} /></span><span>{signedIn ? name || "Account" : "Sign in"}</span>{signedIn && <Settings size={16} aria-hidden />}</Link>
      </div>
    </aside>
    <header className="cinema-mobile-header">
      <Brand />
      <button className="icon-button" onClick={event => openSearch(event.currentTarget)} aria-label="Search movies and TV"><Search size={20} /></button>
    </header>
    <main id="main-content" className="main-content">{children}</main>
    <nav className="archive-bottom" aria-label="Mobile navigation">
      {shortcuts.map(navLink)}
      <button onClick={() => more.current?.showModal()}><Menu size={19} aria-hidden /><span>More</span></button>
    </nav>
    <dialog className="archive-sheet" aria-label="More destinations" ref={more} onClick={event => { if (event.target === event.currentTarget) more.current?.close(); }}>
      <div className="archive-sheet-content">
        <div className="section-heading"><h2>More</h2><button className="icon-button" aria-label="Close menu" onClick={() => more.current?.close()}><X size={20} /></button></div>
        <nav aria-label="Personal navigation">{[...categories, ...secondary, { href: signedIn ? "/settings" : "/account", label: signedIn ? "Settings" : "Sign in" }, { href: "/import", label: "Import & export" }, { href: "/about", label: "About & credits" }].map(({href,label}) => <Link key={href} href={href} onClick={() => more.current?.close()}>{label}<ArrowUpRight size={15} /></Link>)}</nav>
      </div>
    </dialog>
    {search && <SearchDialog open={search} setOpen={closeSearch} signedIn={signedIn} />}
  </div>;
}
