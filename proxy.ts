import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";

const publicPaths = ["/login", "/auth/callback", "/manifest.webmanifest"];

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

export async function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  if (process.env.NODE_ENV !== "production" && host.startsWith("127.0.0.1")) {
    const targetHost = host.replace("127.0.0.1", "localhost");
    const location = `${request.nextUrl.protocol}//${targetHost}${request.nextUrl.pathname}${request.nextUrl.search}`;
    return new NextResponse(null, { status: 307, headers: { Location: location } });
  }

  const isPublicPath = publicPaths.some((path) => request.nextUrl.pathname.startsWith(path));

  if (!env.supabaseUrl || !env.supabasePublishableKey) {
    if (process.env.NODE_ENV === "production" && !isPublicPath) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  if (isPublicPath) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (env.allowedEmails.length && !env.allowedEmails.includes(user.email?.toLowerCase() ?? "")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons|concepts|api).*)"],
};
