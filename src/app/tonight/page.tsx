import { TonightPicker } from "@/components/tonight-picker";
import { requireIdentity } from "@/lib/private";

export const metadata = { title: "Tonight" };

export default async function TonightPage() {
  await requireIdentity("/tonight");
  return <div className="page-stack"><header className="page-heading"><h1>Tonight</h1><p>Pick how you want the night to feel. Get up to three things to watch.</p></header><TonightPicker /></div>;
}
