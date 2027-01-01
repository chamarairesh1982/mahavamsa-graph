import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleRequest } from "../worker.mjs";

const config = JSON.parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url)));
const origin = "https://" + config.routes[0].pattern;
const request = (path, options) => new Request(origin + path, options);

test("Discovery uses only the public portal binding and keeps local routes local", async () => {
  const calls = [];
  const env = {
    PORTAL: { fetch(req) {
      assert.equal(req.headers.has("cookie"), false);
      assert.equal(req.headers.has("authorization"), false);
      calls.push(req.url);
      return new Response("shared");
    } },
    ASSETS: { fetch: () => new Response("local", { headers: { link: "</style.css>; rel=preload" } }) },
  };
  for (const path of ["/.well-known/api-catalog", "/.well-known/agent-card.json", "/.well-known/ai-catalog.json",
    "/.well-known/agent-skills/index.json", "/.well-known/search?q=history"]) {
    assert.ok(config.assets.run_worker_first.includes(path.split("?")[0]));
    const req = request(path + (path.includes("?") ? "&" : "?") + "extra=1",
      { headers: { cookie: "ignored", authorization: "ignored" } });
    assert.equal(await (await handleRequest(req, env)).text(), "shared");
    assert.equal(calls.at(-1), "https://lankaatlas.org" + path);
  }
  for (const req of [request("/.well-known/unknown"), request("/.well-known/api-catalog", { method: "POST" })]) {
    assert.equal(await (await handleRequest(req, env)).text(), "local");
  }
  assert.equal(calls.length, 5);
  for (const accept of ["text/html", "text/markdown"]) {
    const res = await handleRequest(request("/", { headers: { accept } }), env);
    assert.match(res.headers.get("link"), /rel="ai-catalog"/);
    assert.match(res.headers.get("link"), /rel="api-catalog"/);
    assert.match(res.headers.get("vary"), /Accept/i);
    if (accept === "text/html") assert.match(res.headers.get("link"), /preload/);
    else assert.match(await res.text(), /catalogue URNs/);
  }
});
