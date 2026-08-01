# Gear Shell Isolation Worker

This Cloudflare Worker is the optional Browser.js isolation zone. It serves the
three static controller files required by Browser.js on every wildcard hostname
under one root domain.

This repository is configured for an isolation root of `https://greggang.com`.
Browser.js creates controller origins such as `https://peo3w4.greggang.com`.
The Worker handles only these
paths on those subdomains:

- `/controller.html`
- `/sw.js`
- `/controller.sw.js`

It rejects the apex host, unsupported paths, and non-GET/HEAD requests.
All three responses explicitly set
`Cross-Origin-Embedder-Policy: require-corp` and
`Cross-Origin-Resource-Policy: cross-origin`, so the sandbox can load with an
explicit cross-origin resource policy.
The controller registers `/sw.js` with root scope and waits for it to take
control before Browser.js begins proxy navigation.

## Prerequisites

- The `greggang.com` DNS zone is active on Cloudflare.
- You can create a Workers route and a proxied wildcard DNS record for that
  zone.
- Node.js 20 or later is installed locally.

Use the zone apex as the isolation root where possible. `https://greggang.com`
requires only the first-level wildcard `*.greggang.com`. Using
`https://isolation.greggang.com` instead creates hosts like
`hash.isolation.greggang.com`, which require a multi-level wildcard
certificate.

## Configure

Keep `ISOLATION_ROOT` as a hostname only: no scheme, path, port, query string,
or trailing slash. If this Worker is later moved to another zone, update both
`ISOLATION_ROOT` and the route pattern together.

Create a proxied wildcard DNS record in the same Cloudflare zone. The record
must answer for arbitrary first-level hosts, for example
`peo3w4.greggang.com`. Its existing target can remain unchanged: the Worker
returns the three controller resources before Cloudflare contacts that origin.
The Worker route deliberately matches only those three paths, so other requests
continue to the wildcard record's normal origin. Exact DNS records take
precedence over a wildcard record.

This is intentionally a Route deployment, not a Custom Domain deployment.
Cloudflare Custom Domains make the Worker the origin for every path and do not
support wildcard hostnames. Do not attach `greggang.com` or
`*.greggang.com` as Custom Domains to this Worker.

The routes in `wrangler.jsonc` must remain:

```text
*.greggang.com/controller.html
*.greggang.com/sw.js
*.greggang.com/controller.sw.js
```

## Develop and validate

From this directory:

```sh
npx wrangler@4.114.0 deploy --dry-run
node test.mjs
npx wrangler@4.114.0 dev --local
```

`node test.mjs` verifies the Worker routing and response headers without Cloudflare
credentials. The local development server is useful for inspecting assets, but
its localhost URL does not reproduce production wildcard origins; use the HTTPS
checks after deployment to test the full routing path.

## Logs

Workers Logs and invocation logs are enabled for production requests. View them
in Cloudflare under **Workers & Pages > gearshell-isolation > Observability**, or
stream them locally with:

```sh
npx wrangler@4.116.0 tail
```

## Deploy

Authenticate once, then deploy from this directory:

```sh
npx wrangler@4.114.0 login
npx wrangler@4.114.0 deploy
```

After deployment, confirm that a random hostname serves the sandbox files over
HTTPS:

```sh
curl -I https://test.greggang.com/controller.html
curl -I https://test.greggang.com/sw.js
curl -I https://test.greggang.com/controller.sw.js
```

Finally, open Browser settings and set **Isolation origin** to
`https://greggang.com`. Do not enter a wildcard hostname. Browser.js derives
the random controller subdomain itself.

## Updating the Browser.js sandbox

The files in [public](./public) are copied from Browser.js
`packages/sandbox/`. When Browser.js changes its sandbox protocol, replace all
three files together from the same Browser.js revision, review the diff, then
redeploy this Worker.

## Operational notes

- `controller.html` intentionally permits being embedded by the Browser panel.
  Do not add `X-Frame-Options` or a restrictive `frame-ancestors` policy.
- All three files use `Cache-Control: no-cache` so service worker update checks
  obtain the current deployment.
- This Worker is not a network proxy. Browser.js still uses its separately
  configured Wisp WebSocket endpoint for proxied traffic.
