import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { createServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";

  if (!tokenHash || !type) {
    const errorUrl = request.nextUrl.clone();
    errorUrl.pathname = "/forgot-password";
    errorUrl.search = "";
    errorUrl.searchParams.set("error", "link-expired");
    return NextResponse.redirect(errorUrl);
  }

  const safeNext = validateRedirectPath(next);
  const supabase = await createServerClient();

  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });

  if (error) {
    console.error("verifyOtp failed", { type, error: error.message });

    const errorUrl = request.nextUrl.clone();
    errorUrl.pathname = type === "recovery" ? "/forgot-password" : "/login";
    errorUrl.search = "";
    errorUrl.searchParams.set("error", "link-expired");
    return NextResponse.redirect(errorUrl);
  }

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = safeNext;
  redirectUrl.search = "";

  if (type === "recovery" && safeNext === "/reset-password") {
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.redirect(redirectUrl);
}

function validateRedirectPath(path: string): string {
  if (
    !path ||
    !path.startsWith("/") ||
    path.startsWith("//")
  ) {
    return "/dashboard";
  }

  return path;
}
