// Cloudflare Worker that sources static assets from the LearnNCode-org/LearnNCode-org
// GitHub repository. This allows Cloudflare Workers Sites deployment even though the
// site's content lives in a different repository.
const GITHUB_BASE = "https://raw.githubusercontent.com/LearnNCode-org/LearnNCode-org/main";

const CACHE_TTL = 300; // seconds

const CONTENT_TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "application/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
  [".txt", "text/plain; charset=utf-8"],
  [".xml", "application/xml; charset=utf-8"],
]);

const MULTIPLE_SLASHES = /\/{2,}/g;

function hasExtension(pathname) {
  const filename = pathname.split("/").pop() ?? "";
  return filename.includes(".");
}

function ensureLeadingSlash(pathname) {
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

function normalisePathname(pathname) {
  if (!pathname) {
    return "/";
  }

  try {
    pathname = decodeURIComponent(pathname);
  } catch (_) {
    // Leave the original pathname if decoding fails.
  }

  pathname = pathname.replace(MULTIPLE_SLASHES, "/");
  return pathname === "" ? "/" : pathname;
}

function appendIndexHtml(pathname) {
  return pathname.endsWith("/") ? `${pathname}index.html` : `${pathname}/index.html`;
}

function guessContentType(pathname) {
  const dotIndex = pathname.lastIndexOf(".");
  if (dotIndex === -1) {
    return "application/octet-stream";
  }

  const extension = pathname.slice(dotIndex);
  return CONTENT_TYPES.get(extension) ?? "application/octet-stream";
}

async function fetchFromGitHub(pathname, request) {
  const upstreamUrl = `${GITHUB_BASE}${ensureLeadingSlash(pathname)}`;
  const init = {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    cf: {
      cacheEverything: true,
      cacheTtl: CACHE_TTL,
    },
    headers: {
      "User-Agent": "learnncode-cloudflare-worker/1.0 (+https://github.com/LearnNCode-org/LearnNCode-org)",
    },
  };

  const upstreamResponse = await fetch(upstreamUrl, init);
  if (!upstreamResponse.ok) {
    return upstreamResponse;
  }

  const response = new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: upstreamResponse.headers,
  });

  if (!response.headers.has("Content-Type")) {
    response.headers.set("Content-Type", guessContentType(pathname));
  }

  response.headers.set("Cache-Control", `public, max-age=${CACHE_TTL}`);
  response.headers.set("X-Content-Sourced-From", "LearnNCode-org/LearnNCode-org");
  return response;
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: {
          Allow: "GET, HEAD",
        },
      });
    }

    const url = new URL(request.url);
    const pathname = normalisePathname(url.pathname);

    if (pathname.includes("..")) {
      return new Response("Bad Request", { status: 400 });
    }

    const candidatePaths = [];
    if (pathname === "/") {
      candidatePaths.push("/index.html");
    } else {
      candidatePaths.push(pathname);
      if (!hasExtension(pathname)) {
        candidatePaths.push(appendIndexHtml(pathname));
      }
      candidatePaths.push("/index.html");
    }

    const seen = new Set();
    for (const candidate of candidatePaths) {
      if (seen.has(candidate)) {
        continue;
      }
      seen.add(candidate);

      const response = await fetchFromGitHub(candidate, request);
      if (response.ok) {
        return response;
      }
      if (response.status !== 404) {
        return response;
      }
    }

    const notFoundResponse = await fetchFromGitHub("/404.html", request);
    if (notFoundResponse.ok) {
      return notFoundResponse;
    }

    return new Response("Not Found", { status: 404 });
  },
};
