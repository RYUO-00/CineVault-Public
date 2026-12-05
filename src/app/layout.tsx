import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "./globals.css";
import { Shell } from "@/components/shell";
import { ServiceWorker } from "@/components/service-worker";
import { brand } from "@/lib/media";
import { identity, profile } from "@/lib/supabase";

export const metadata: Metadata = {
  title: { default: brand.name, template: "%s • " + brand.name },
  description: brand.description,
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { themeColor: "#14111c", colorScheme: "dark", viewportFit: "cover" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [{ userId }, settings] = await Promise.all([identity(), profile()]);
  return <html lang="en" data-appearance={settings?.appearance || "dark"}>
    <body><Shell signedIn={!!userId} name={settings?.display_name}>{children}</Shell><ServiceWorker /></body>
  </html>;
}
