import { createServerClient as createSupabaseServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const getSupabaseUrl = () => {
  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
  }

  return supabaseUrl;
};

const getSupabasePublishableKey = () => {
  if (!supabasePublishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
  }

  return supabasePublishableKey;
};

type UserRole = "admin" | "professional" | "receptionist";

const protectedRoutePrefixes = [
  "/dashboard",
  "/agenda",
  "/recepcao",
  "/finance",
  "/services",
  "/mobile",
  "/usuarios",
];

const authRoutes = new Set(["/login", "/register", "/forgot-password"]);
const mobileAuthRoutes = new Set([
  "/mobile/login",
  "/mobile/forgot-password",
]);

const roleRedirectMap: Record<UserRole, string> = {
  admin: "/dashboard",
  professional: "/agenda",
  receptionist: "/recepcao",
};

const MOBILE_HOME = "/mobile/comandas";

const isMobilePath = (pathname: string) =>
  pathname === "/mobile" || pathname.startsWith("/mobile/");

const isProtectedRoute = (pathname: string) => {
  if (mobileAuthRoutes.has(pathname)) return false;
  return protectedRoutePrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
};

const getRoleRedirectPath = async (
  supabase: ReturnType<typeof createSupabaseServerClient>,
  userId: string
) => {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    const role =
      profile && typeof profile === "object" && "role" in profile
        ? (profile.role as UserRole)
        : null;

    if (role && role in roleRedirectMap) {
      return roleRedirectMap[role];
    }
  } catch (error) {
    console.error("Failed to resolve role redirect path", error);
  }

  return "/dashboard";
};

export const updateSession = async (request: NextRequest) => {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createSupabaseServerClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));

          response = NextResponse.next({
            request: { headers: request.headers },
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  if (!user && isProtectedRoute(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = isMobilePath(pathname) ? "/mobile/login" : "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("redirectTo", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && mobileAuthRoutes.has(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = MOBILE_HOME;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (user && authRoutes.has(pathname)) {
    if (pathname === "/forgot-password") {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl);
    }

    const redirectPath = await getRoleRedirectPath(supabase, user.id);
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = redirectPath;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
};
