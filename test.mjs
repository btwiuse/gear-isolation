import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "./src/index.js";

const env = {
  ISOLATION_ROOT: "greggang.com",
  ASSETS: {
    fetch: async () =>
      new Response("sandbox asset", {
        headers: { "Content-Type": "text/plain" },
      }),
  },
};

async function request(url, init) {
  return worker.fetch(new Request(url, init), env);
}

const controller = await request("https://test.greggang.com/controller.html");
assert.equal(controller.status, 200);
assert.equal(controller.headers.get("Cache-Control"), "no-cache");
assert.equal(
  controller.headers.get("Cross-Origin-Embedder-Policy"),
  "require-corp",
);
assert.equal(
  controller.headers.get("Cross-Origin-Resource-Policy"),
  "cross-origin",
);
assert.equal(controller.headers.get("Service-Worker-Allowed"), "/");
assert.equal(controller.headers.get("X-Content-Type-Options"), "nosniff");

assert.equal(
  (await request("https://greggang.com/controller.html")).status,
  404,
);
assert.equal((await request("https://test.greggang.com/unknown")).status, 404);
assert.equal(
  (
    await request("https://test.greggang.com/sw.js", {
      method: "POST",
    })
).status,
  405,
);

const sandboxServiceWorker = await readFile(
  new URL("./public/controller.sw.js", import.meta.url),
  "utf8",
);
assert.match(
  sandboxServiceWorker,
  /Cross-Origin-Embedder-Policy["']?,\s*["']require-corp/,
);
assert.match(
  sandboxServiceWorker,
  /Cross-Origin-Resource-Policy["']?,\s*["']cross-origin/,
);

console.log("Isolation Worker tests passed.");
