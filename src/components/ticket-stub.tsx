import Image from "next/image";
import Link from "next/link";
import { Artwork } from "./artwork";
import { ArtworkTint } from "./artwork-tint";
import { mediaHref } from "@/lib/media";
import { moodIcons, stubSeat } from "@/lib/stubs";
import type { WatchEvent } from "@/lib/private";
import type { CSSProperties } from "react";

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function TicketStub({ event, rating }: { event: WatchEvent; rating?: number | null }) {
  const ticket = stubSeat(event.id);
  return <article className="ticket-stub" style={{ "--ticket-turn": ticket.rotation + "deg" } as CSSProperties}>
    <ArtworkTint path={event.media.poster} />
    <div className="ticket-body">
      <Artwork path={event.media.poster} sizes="76px" />
      <div className="ticket-copy">
        <time dateTime={event.watched_at}>{dateTime.format(new Date(event.watched_at))} UTC</time>
        <h3><Link href={mediaHref(event.media)}>{event.media.title}</Link></h3>
        <p>{[event.episode_number && "S" + event.season_number + " E" + event.episode_number, event.rewatch && "Rewatch", rating && rating + "/10 personal rating"].filter(Boolean).join(" · ")}</p>
        {event.mood && <span className="ticket-mood"><span aria-hidden="true">{moodIcons[event.mood]}</span> {event.mood}</span>}
      </div>
      {(event.companions || event.venue || event.notes) && <div className="ticket-notes">
        {(event.companions || event.venue) && <p>{[event.companions && "With " + event.companions, event.venue && "At " + event.venue].filter(Boolean).join(" · ")}</p>}
        {event.notes && <p>{event.notes}</p>}
      </div>}
    </div>
    <footer className="ticket-tear">
      <Image src="/brand-mark.svg" alt="CineVault" width={28} height={28} unoptimized />
      <span>Admit one <strong>№ {ticket.number}</strong></span>
      <span>Row <strong>{ticket.row}</strong></span><span>Seat <strong>{ticket.seat}</strong></span>
    </footer>
  </article>;
}
