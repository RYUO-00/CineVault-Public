"use client";

import type { ImageLoaderProps } from "next/image";

export default function imageLoader({ src, width }: ImageLoaderProps) {
  const match = src.match(/^https:\/\/image\.tmdb\.org\/t\/p\/\w+\/(\w+\.(?:jpg|png|webp))$/);
  if (!match) return src;
  const size = width <= 185 ? "w185" : width <= 342 ? "w342" : width <= 500 ? "w500" : width <= 780 ? "w780" : "w1280";
  return "https://image.tmdb.org/t/p/" + size + "/" + match[1];
}
