export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) {
      return response;
    }

    const url = new URL(request.url);

    // For requests without a file extension (e.g. `/blog`), fall back to the
    // root index.html so that static navigation still works when hosted behind
    // a Worker.
    const pathname = url.pathname;
    const hasExtension = pathname.split('/').pop()?.includes('.') ?? false;
    if (!hasExtension) {
      const fallback = await env.ASSETS.fetch(new Request(new URL('/index.html', url.origin), request));
      if (fallback.status !== 404) {
        return fallback;
      }
    }

    // Try to serve a dedicated 404 page if present, otherwise return the
    // original 404 response from the asset fetch.
    const notFound = await env.ASSETS.fetch(new Request(new URL('/404.html', url.origin), request));
    if (notFound.status !== 404) {
      return notFound;
    }

    return response;
  },
};
