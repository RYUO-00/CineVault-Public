import Link from "next/link";
import { Film } from "lucide-react";

export default function NotFound() {
  return <div className="empty-state"><Film size={30} /><h1>Title or page unavailable</h1><p>Find another movie or TV series in Discover.</p><Link className="primary-button" href="/discover">Browse Discover</Link></div>;
}
