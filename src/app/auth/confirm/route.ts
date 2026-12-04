import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { database } from "@/lib/supabase";
import { localPath } from "@/lib/paths";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = localPath(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const token = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const db = await database();
  if (db) {
    if (code) {
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, url));
    } else if (token && type && ["email", "signup", "recovery"].includes(type)) {
      const { error } = await db.auth.verifyOtp({ type: type as EmailOtpType, token_hash: token });
      if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/account?mode=reset" : next, url));
    }
  }
  return NextResponse.redirect(new URL("/account?error=expired", url));
}
