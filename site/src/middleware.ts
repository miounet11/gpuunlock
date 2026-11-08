import { NextRequest, type NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { publicOrigin } from "./lib/request-origin";

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest): NextResponse {
  // Next builds the request origin from the address the server was started on, so behind a
  // reverse proxy the locale redirect for "/" answers with
  // `location: https://localhost:3300/en`, which sends visitors off-site. Rebuild the origin
  // from the forwarded headers before handing the request to next-intl, which composes the
  // redirect URL from request.url.
  //
  // Only safe methods are rebuilt: a request whose body has already been read cannot be
  // cloned, and no route under this matcher accepts a body.
  if (request.method === "GET" || request.method === "HEAD") {
    const url = new URL(request.url);
    const origin = publicOrigin(request.headers, url);

    if (origin) {
      const rebuilt = new URL(url.toString());
      rebuilt.protocol = `${origin.protocol}:`;
      rebuilt.host = origin.host;
      // Setting .host keeps the port of the original URL, which is the port the Node
      // server listens on. The public URL carries the default port, so drop it.
      rebuilt.port = "";

      if (rebuilt.toString() !== url.toString()) {
        return intlMiddleware(new NextRequest(rebuilt, request));
      }
    }
  }

  return intlMiddleware(request);
}

export const config = {
  // `localePrefix: "always"` puts every page under /<locale>. A request without one used to
  // skip this middleware entirely — the matcher listed only "/" and the locale pattern — and
  // fall through to the 404 route: 147 times in 14 days, from YandexBot and ClaudeBot
  // guessing bare paths (e.g. /id/10de-249c, /downloads). Covering the bare paths lets
  // next-intl answer with its 301 to the default locale instead.
  matcher: [
    "/",
    "/(en|zh|ja|de|fr|es|pt)/:path*",
    // Every other page path, excluding what nginx serves directly and what must stay 404
    // (build assets, the root icons/sitemap/robots/llms files, the IndexNow key, and
    // /.well-known).
    "/((?!_next|api|icon\\.ico|favicon|apple-touch-icon|sitemap|robots\\.txt|llms|data/|images/|\\.well-known|[0-9a-f]{32}\\.txt).*)",
  ],
};
