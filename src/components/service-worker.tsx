"use client";
import { useEffect, useState } from "react";

export function ServiceWorker() {
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
    let disposed = false;
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then(registration => {
        if (!disposed && registration.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (!disposed && worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker);
          });
        });
      }).catch(() => {});
    }
    return () => { disposed = true; window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return <>{offline && <p role="status" className="connection-status">You’re offline. Reconnect to change your library.</p>}
    {waiting && !offline && <div className="connection-status">An update is ready. <button className="quiet-button" onClick={() => {
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
      waiting.postMessage("activate");
    }}>Reload</button></div>}</>;
}
