"use client";

import { useEffect, useRef } from "react";
import { imageOf } from "@/lib/media";

const cache = new Map<string, Promise<string | undefined>>();

function sample(url: string) {
  let pending = cache.get(url);
  if (pending) return pending;
  pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  }).then(image => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 12;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0, 12, 12);
    const pixels = context.getImageData(0, 0, 12, 12).data;
    let strength = 0;
    const channels = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
      const values = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const high = Math.max(...values);
      const weight = high >= 28 ? (high - Math.min(...values)) / high : 0;
      strength += weight;
      values.forEach((value, index) => { channels[index] += value * weight; });
    }
    if (strength < 5) return;
    return "rgb(" + channels.map(value => Math.round(18 + value / strength * 0.24)).join(" ") + ")";
  }).catch(() => undefined);
  if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  cache.set(url, pending);
  return pending;
}

export function ArtworkTint({ path }: { path: string | null }) {
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const url = imageOf(path, "w185");
    const target = anchor.current?.closest<HTMLElement>(".archive-detail");
    if (!url || !target) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void sample(url).then(tint => { if (active && tint) target.style.setProperty("--detail-tint", tint); });
    }, 450);
    return () => { active = false; window.clearTimeout(timer); target.style.removeProperty("--detail-tint"); };
  }, [path]);
  return <span hidden ref={anchor} />;
}
