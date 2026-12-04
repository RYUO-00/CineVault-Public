import Image from "next/image";
import { Film } from "lucide-react";
import { imageOf } from "@/lib/media";

export function Artwork({ path, kind = "poster", alt = "", eager = false, className = "", sizes }: {
  path: string | null; kind?: "poster" | "backdrop" | "person" | "still"; alt?: string; eager?: boolean; className?: string; sizes?: string;
}) {
  const src = imageOf(path, kind === "backdrop" ? "w1280" : kind === "poster" ? "w500" : "w342");
  return <span className={"artwork artwork-" + kind + " " + className}>
    <Film aria-hidden size={25} />
    {src && <Image src={src} alt={alt} fill sizes={sizes || (kind === "backdrop" ? "(max-width: 768px) 100vw, 80vw" : kind === "poster" ? "(max-width: 650px) 31vw, 200px" : "220px")} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />}
  </span>;
}
