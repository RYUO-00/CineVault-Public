"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, ChartNoAxesCombined, Clapperboard, Compass, FolderClosed, House, LibraryBig, Menu, PanelLeftClose, Search, Settings, UserRound, X } from "lucide-react";
import { brand } from "@/lib/media";
const SearchDialog = dynamic(() => import("./search-dialog").then(module => module.SearchDialog), { ssr: false });

const destinations = [
  { href: "/", label: "Home", Icon: House },
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/library", label: "My library", Icon: LibraryBig },
  { href: "/watchlist", label: "Watchlist", Icon: Bookmark },
  { href: "/diary", label: "Watch diary", Icon: Clapperboard },
  { href: "/collections", label: "Collections", Icon: FolderClosed },
  { href: "/stats", label: "Statistics", Icon: ChartNoAxesCombined },
  { href: "/settings", label: "Settings", Icon: Settings },
];
export function Brand({ onClick }: { onClick?: () => void }) {
  return <Link href="/" className="brand" aria-label={brand.name + " home"} onClick={onClick}><span className="brand-icon"><Clapperboard size={20} strokeWidth={2.1} /></span><span className="brand-text">{brand.name}</span></Link>;
}
export function Shell({ children, signedIn, name }: { children: ReactNode; signedIn: boolean; name?: string | null }) {
  const pathname = usePathname();
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [compact, setCompact] = useState(false);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const mobileClose = useRef<HTMLButtonElement>(null);
  useEffect(() => { document.documentElement.classList.add("js"); }, []);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearch(open => !open);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (!menu) return;
    mobileClose.current?.focus();
    function hide(event: KeyboardEvent) {
      if (event.key === "Escape") { setMenu(false); requestAnimationFrame(() => mobileToggle.current?.focus()); }
    }
    const wide = window.matchMedia("(min-width: 701px)");
    const resize = () => { if (wide.matches) setMenu(false); };
    wide.addEventListener("change", resize);
    window.addEventListener("keydown", hide);
    return () => { window.removeEventListener("keydown", hide); wide.removeEventListener("change", resize); };
  }, [menu]);
  const navLink = ({ href, label, Icon }: typeof destinations[number]) => {
    const active = href === "/" ? pathname === href : pathname.startsWith(href);
    return <Link href={href} title={label} key={href} aria-current={active ? "page" : undefined} onClick={() => setMenu(false)}><Icon size={19} strokeWidth={1.8} aria-hidden /><span>{label}</span></Link>;
  };
  return <div className={"shell" + (compact ? " shell-compact" : "")}>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className={"sidebar" + (menu ? " sidebar-open" : "")}>
      <div className="sidebar-brand"><Brand onClick={() => setMenu(false)} /><button className="icon-button sidebar-toggle" onClick={() => setCompact(!compact)} aria-label={compact ? "Expand navigation" : "Collapse navigation"}><PanelLeftClose size={17} /></button><button ref={mobileClose} className="icon-button mobile-close" onClick={() => { setMenu(false); requestAnimationFrame(() => mobileToggle.current?.focus()); }} aria-label="Close menu"><X size={21} /></button></div>
      <nav aria-label="Main navigation" className="sidebar-nav">
        <div>{destinations.slice(0, 2).map(navLink)}</div>
        <div><p className="nav-label">Personal</p>{destinations.slice(2, 7).map(navLink)}</div>
      </nav>
      <div className="sidebar-bottom">
        <nav aria-label="Preferences" className="sidebar-nav">{destinations.slice(7).map(navLink)}</nav>
        <Link className="sidebar-credits" href="/about">About &amp; credits</Link>
      </div>
    </aside>
    {menu && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenu(false)} />}
    <div className="shell-main" inert={menu || undefined}>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="mobile-brand"><button ref={mobileToggle} className="icon-button" aria-expanded={menu} aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={22} /></button><Brand /></div>
          <span className="topbar-location">{pathname === "/" ? "Home" : destinations.find(item => item.href !== "/" && pathname.startsWith(item.href))?.label || (pathname.startsWith("/title/") ? "Title details" : brand.name)}</span>
          <div className="topbar-actions">
            <button className="global-search" onClick={() => setSearch(true)} aria-label="Search movies and TV"><Search size={17} /><span>Search movies, TV and more</span><kbd>Ctrl K</kbd></button>
            <Link className="account-button" href={signedIn ? "/settings" : "/account"} aria-label={signedIn ? name || "Account" : "Sign in"}><UserRound size={18} aria-hidden /><span>{signedIn ? name || "Account" : "Sign in"}</span></Link>
          </div>
        </div>
      </header>
      <main id="main-content" className="main-content">{children}</main>
    </div>
    <nav className="mobile-nav" aria-label="Mobile navigation" inert={menu || undefined}>
      {destinations.slice(0, 2).map(navLink)}
      <button onClick={() => setSearch(true)}><Search size={20} /><span>Search</span></button>
      {destinations.slice(2, 4).map(navLink)}
    </nav>
    {search && <SearchDialog open={search} setOpen={setSearch} />}
  </div>;
}
