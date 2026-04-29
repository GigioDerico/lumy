import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/agenda/:path*",
    "/recepcao/:path*",
    "/finance/:path*",
    "/services/:path*",
    "/mobile/:path*",
    "/login",
    "/register",
    "/forgot-password",
  ],
};
