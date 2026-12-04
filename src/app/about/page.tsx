import Image from "next/image";
import { brand } from "@/lib/media";

export const metadata = { title: "About & credits" };
export default function About() {
  return <div className="page-stack">
    <header className="page-heading"><h1>About {brand.name}</h1><p>{brand.description}</p></header>
    <section className="panel content-section"><h2>Data and artwork</h2>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      <a href="https://www.themoviedb.org" aria-label="The Movie Database"><Image src="/credits/tmdb.svg" alt="TMDB" width={111} height={37} /></a>
    </section>
    <section className="panel content-section"><h2>Library privacy</h2><p>Your library, notes, collections and watch diary are private to your account. Settings include data export and account deletion.</p></section>
  </div>;
}
