const SANDBOX_PATHS = new Set([
  "/controller.html",
  "/sw.js",
  "/controller.sw.js",
]);

function isSandboxHost(hostname, rootDomain) {
  const root = rootDomain.toLowerCase();
  const host = hostname.toLowerCase();
  return host !== root && host.endsWith(`.${root}`);
}

function requestHostname(request) {
  const host = request.headers.get("Host");
  if (!host) return new URL(request.url).hostname;
  return host.replace(/:\\d+$/, "").replace(/\\.$/, "");
}

function withSandboxHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-cache");
  headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Service-Worker-Allowed", "/");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const rootDomain = env.ISOLATION_ROOT;

    if (!rootDomain || !isSandboxHost(requestHostname(request), rootDomain)) {
      return new Response("Not found", { status: 404 });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    if (!SANDBOX_PATHS.has(url.pathname)) {
      return new Response("Not found", { status: 404 });
    }

    return withSandboxHeaders(await env.ASSETS.fetch(request));
  },
};
