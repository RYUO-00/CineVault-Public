import Link from "next/link";
import Image from "next/image";

export default function NotFound() {
  return <div className="empty-state brand-state"><Image src="/brand-mark.svg" width={70} height={70} alt="" unoptimized /><h1>Title or page unavailable</h1><p>That screening isn’t on our schedule. Find something else in Discover.</p><Link className="primary-button" href="/discover">Browse Discover</Link></div>;
}
