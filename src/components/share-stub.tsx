"use client";

import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";

export function ShareStub({ id }: { id: string }) {
  const [size, setSize] = useState("4x5");
  const [note, setNote] = useState(false);
  const [open, setOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [prepared, setPrepared] = useState<{ url: string; retry: number; file: File | null }>();
  const url = "/api/stubs/" + id + "?size=" + size + (note ? "&note=1" : "");
  const current = prepared?.url === url && prepared.retry === retry ? prepared : null;
  useEffect(() => {
    if (!open || current) return;
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error("Image unavailable");
      const file = new File([await response.blob()], "cinevault-ticket.png", { type: "image/png" });
      if (!controller.signal.aborted) setPrepared({ url, retry, file });
    }).catch(() => { if (!controller.signal.aborted) setPrepared({ url, retry, file: null }); });
    return () => controller.abort();
  }, [open, url, retry, current]);
  async function share() {
    const file = current?.file;
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "CineVault ticket" }); return; }
      catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    const download = document.createElement("a");
    download.href = URL.createObjectURL(file);
    download.download = file.name;
    download.click();
    window.setTimeout(() => URL.revokeObjectURL(download.href), 1000);
  }
  return <details className="stub-share" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="secondary-button"><Share2 size={16} aria-hidden />Share stub</summary>
    <div className="stub-share-options">
      <label>Image size<select value={size} onChange={event => setSize(event.target.value)}><option value="4x5">Portrait · 4:5</option><option value="9x16">Story · 9:16</option></select></label>
      <label className="checkbox-label"><input type="checkbox" checked={note} onChange={event => setNote(event.target.checked)} />Include note</label>
      <button type="button" className="primary-button" onClick={() => void share()} disabled={!current?.file}>{current ? "Share or download PNG" : "Preparing image…"}</button>
      {current && !current.file && <><p className="form-error" role="alert">Could not prepare the ticket image.</p><button type="button" className="secondary-button" onClick={() => setRetry(value => value + 1)}>Try again</button></>}
    </div>
  </details>;
}
