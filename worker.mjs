export function prefersMarkdown(acceptHeader) {
  if (!acceptHeader || typeof acceptHeader !== "string") return false;
  let mdExact = null;
  let htmlExact = null;
  let textWild = null;
  let anyWild = null;

  for (const part of acceptHeader.split(",")) {
    const segments = part.trim().split(";").map((s) => s.trim()).filter(Boolean);
    if (!segments.length) continue;
    const type = segments[0].toLowerCase();
    let q = 1;
    let validQ = true;
    for (let i = 1; i < segments.length; i++) {
      const m = /^q\s*=\s*([0-9.]+)$/i.exec(segments[i]);
      if (m) {
        const parsed = Number(m[1]);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          validQ = false;
        } else {
          q = parsed;
        }
      }
    }
    if (!validQ) continue;
    if (type === "text/markdown" || type === "text/x-markdown") {
      mdExact = mdExact === null ? q : Math.max(mdExact, q);
    } else if (type === "text/html") {
      htmlExact = htmlExact === null ? q : Math.max(htmlExact, q);
    } else if (type === "text/*") {
      textWild = textWild === null ? q : Math.max(textWild, q);
    } else if (type === "*/*") {
      anyWild = anyWild === null ? q : Math.max(anyWild, q);
    }
  }

  if (mdExact === null || mdExact <= 0) return false;
  const effectiveHtml =
    htmlExact !== null ? htmlExact : textWild !== null ? textWild : anyWild !== null ? anyWild : 0;
  return mdExact >= effectiveHtml;
}

function appendVaryAccept(headers) {
  const existing = headers.get("vary");
  if (!existing) {
    headers.set("vary", "Accept");
  } else if (!existing.split(",").map((v) => v.trim().toLowerCase()).includes("accept")) {
    headers.set("vary", `${existing}, Accept`);
  }
}

const SECURITY_HEADERS = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

// Only public discovery documents are shared. Never forward credentials, arbitrary paths or bodies.
const discoveryPaths = new Set([
  "/.well-known/api-catalog",
  "/.well-known/ai-catalog.json",
  "/.well-known/agent-card.json",
  "/.well-known/agent-skills/index.json",
  "/.well-known/mcp/server-card.json",
  "/.well-known/search",
  "/auth.md",
]);

function portalDiscovery(request, env, path) {
  if (!discoveryPaths.has(path) || !["GET", "HEAD"].includes(request.method)) return null;
  const target = new URL(path, "https://lankaatlas.org");
  if (path === "/.well-known/search") {
    for (const q of new URL(request.url).searchParams.getAll("q")) target.searchParams.append("q", q);
  }
  return env.PORTAL.fetch(new Request(target, { method: request.method, redirect: "manual" }));
}

const DISCOVERY_LINK_HEADER = [
  '<https://lankaatlas.org/.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json"',
  '<https://lankaatlas.org/.well-known/search>; rel="search"; type="text/markdown"',
  '<https://chronicles.lankaatlas.org/>; rel="canonical"',
  '<https://lankaatlas.org/.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '<https://chronicles.lankaatlas.org/llms.txt>; rel="service-doc"; type="text/plain"',
].join(", ");

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const shared = portalDiscovery(request, env, url.pathname);
  if (shared) return shared;
  const isDocRoute = (request.method === "GET" || request.method === "HEAD") &&
    (url.pathname === "/" || url.pathname === "/index.html");

  if (isDocRoute && prefersMarkdown(request.headers.get("accept"))) {
    const mdResp = await env.ASSETS.fetch(new Request(new URL("/llms.txt", url), { method: "GET" }));
    if (mdResp.ok) {
      const mdText = (await mdResp.text()) +
        "\n\nUse the shared [evidence assistant](https://lankaatlas.org/.well-known/agent-card.json) with public catalogue URNs from the [evidence explorer](https://research.lankaatlas.org/workspace). Coverage varies by collection.\n";
      const approxTokens = Math.max(1, Math.ceil(mdText.length / 4));
      return new Response(request.method === "HEAD" ? null : mdText, {
        status: 200,
        headers: {
          ...SECURITY_HEADERS,
          "content-type": "text/markdown; charset=utf-8",
          "vary": "Accept",
          "link": DISCOVERY_LINK_HEADER,
          "content-signal": "search=yes, ai-input=yes, ai-train=no",
          "x-markdown-tokens": String(approxTokens),
          "cache-control": "public, max-age=300, must-revalidate",
        },
      });
    }
  }

  const assetResp = await env.ASSETS.fetch(request);
  if (!isDocRoute) return assetResp;

  const headers = new Headers(assetResp.headers);
  appendVaryAccept(headers);
  headers.append("link", DISCOVERY_LINK_HEADER);
  return new Response(assetResp.body, {
    status: assetResp.status,
    statusText: assetResp.statusText,
    headers,
  });
}

export default { fetch: handleRequest };
