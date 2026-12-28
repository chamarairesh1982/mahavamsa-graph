# මහාවංසය · Mahāvaṃsa Knowledge Graph

ශ්‍රී ලංකාවේ වංසකථාවල රජවරුන්, රාජ වංශ, ස්ථාන සහ සිදුවීම් අතර සබඳතා මූලාශ්‍ර සමඟ ගවේෂණය කළ හැකි සිංහල-ප්‍රමුඛ ත්‍රිමාන ජාලයකි. සෑම සබඳතාවකටම මූලාශ්‍ර යොමුවක් ඇත. වංසකථා ප්‍රකාශ, සංස්කාරක නිගමන සහ ස්වාධීන සාක්ෂි වෙන්කර දක්වයි.

A Sinhala-first digital heritage atlas built around a simple rule: **every relationship needs a receipt**. Explore the royal lines, events, monuments and locations described by the chronicles through late Anuradhapura. This is curated coverage, not a census of every reign.

**[GitHub Pages](https://chamarairesh1982.github.io/mahavamsa-graph/)** · **[ChatGPT Site](https://mahavamsa-graph.laceypigeon64.chatgpt.site/)** · **[About & Sources](https://chamarairesh1982.github.io/mahavamsa-graph/#about)**

## Explore

- **3D Cosmos:** orbit, zoom and focus on a dynastic cluster, with label prioritisation and collision avoidance. The site also has a 2D dynasty tree, chronological timeline and keyboard-accessible entity list. It falls back to a 2D network when WebGL is unavailable.
- **Lineage Flight:** choose two entities or a curated journey. The weighted route favours explicit links. Gold marks the chain; each step has a bilingual receipt and indicates when a link is traversed backwards. Play the route or step by hand. Reduced-motion users get manual stepping.
- **Bilingual UI:** Sinhala is the default. The Sinhala / English switch changes labels, search, receipts, and methodology. `/` or `Ctrl/⌘+K` focuses search.
- **Ask the graph:** local answers for builders, dynasties, recorded family links and successors. Unsupported questions return no answer. No API key, hosted LLM or telemetry is required.

## Provenance and graph schema

`data/mahavamsa-kg.json` is a typed property graph with a JSON-LD context. Types include royal and historical persons, dynasties, capitals, monuments, events, and source chapters. Directed links represent succession, kinship, patronage, construction, historical events, and source navigation. Their direction is not reversed simply because the interface can traverse them backwards.

Every edge stores a bilingual chapter-and-section `citation`, its primary URL, `evidence_type` (`explicit` or `inferred`), and Sinhala/English `quote_summary` fields. Summaries are editorial paraphrases, not diplomatic transcriptions. **Explicit** means directly stated in the passage, not independently proven. **Inferred** flags editorial grouping or contextual links. Source-navigation edges do not count as historical claims or shortcuts through the lineage graph. [Data notes](data/README.md) document uncertainty, sources, and curated limits.

Primary editions: [Geiger and Bode, Mahāvaṃsa (1912)](https://archive.org/details/mahavamsagreatch00geigrich) and [Geiger and Rickmers, Cūḷavaṃsa](https://books.lakdiva.org.lk/culavamsa/vol_2.html). The application includes links to chapter/section receipts and identifies later continuations separately.

## Develop and deploy

```sh
npm ci
npm run verify-kg
npm test
npm run dev
npm run build
```

Node.js 22 is used by GitHub Actions. The verifier fails for duplicate IDs, broken endpoints, self-loops, missing bilingual labels, missing evidence metadata or receipts, zero-degree nodes, and historical entries linked only to a source chapter. It generates the About page audit counts; it does not independently authenticate historical claims.

GitHub Actions builds and deploys verified `main` releases to GitHub Pages. The Vite base is relative so the same build works on GitHub’s project subpath and the ChatGPT Site’s root. The methodology view uses `#about`, which is safe on static hosts and preserves the graph state.

Browser smoke tests: `npm exec -- playwright-core install chromium --only-shell`; start `npm run preview -- --port 4174`, then `npm run test:browser`. To use an existing Chromium, set `CHROMIUM_BIN`.

## Contribute or extend

Submit a pull request with bilingual labels, exact primary-source chapter and verse or passage section, confidence and evidence type for every new assertion. Do not turn an unknown year, disputed dynasty or traditional episode into certainty.

Potential next packs: Polonnaruwa, Dambadeniya, Kotte and Kandy. A read-only MCP or GraphRAG interface could reuse the same receipts and edge directions. [Architecture](docs/ARCHITECTURE.md).

## Companion Spatial Atlas & Live MCP

- **Lanka Atlas (ලංකා සිතියම · இலங்கை வரைபடம்):** [https://lanka-atlas.web.app/](https://lanka-atlas.web.app/) — Standalone trilingual (Sinhala / Tamil / English) citation-first historical geography, epigraphy (18 inscriptions), hydraulic cascades, and 100-site heritage atlas of Sri Lanka with deep links back into this Mahāvaṃsa Knowledge Graph.
- **Live Public Read-Only MCP Endpoint (Cloudflare Workers):** `https://lanka-atlas-mcp.chamara-iresh.workers.dev/api/mcp` ([health](https://lanka-atlas-mcp.chamara-iresh.workers.dev/health))
- **Repository:** [chamarairesh1982/lanka-atlas](https://github.com/chamarairesh1982/lanka-atlas)
