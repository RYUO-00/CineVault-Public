"use client";
import Image from "next/image";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="empty-state brand-state"><Image src="/brand-mark.svg" width={70} height={70} alt="" unoptimized /><h1>Something went wrong</h1><p>We couldn’t open this screen. Try again in a moment.</p><button className="primary-button" onClick={reset}>Try again</button></div>;
}
