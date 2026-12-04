"use client";
import { AlertTriangle } from "lucide-react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="empty-state"><AlertTriangle size={30} /><h1>Something went wrong</h1><p>Check your connection and try again.</p><button className="primary-button" onClick={reset}>Try again</button></div>;
}
