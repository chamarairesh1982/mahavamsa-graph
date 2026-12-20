# mahavamsa-graph

A Sinhala-first, source-linked atlas of Sri Lanka’s chronicles. Explore rulers, dynasties, capitals, monuments and events in a network, dynasty hierarchy, or chronological timeline. The bilingual inspector links each claim to its chapter.

**GitHub Pages:** [Mahāvaṃsa Knowledge Graph](https://chamarairesh1982.github.io/mahavamsa-graph/). An owner must select **GitHub Actions** once in [Settings → Pages](https://github.com/chamarairesh1982/mahavamsa-graph/settings/pages) if Pages is not yet configured.

## Run locally

```sh
npm ci
npm test
npm run dev
npm run build
```

The deploy workflow tests and builds commits to `main` and publishes the resulting static site to Pages. Pull requests are tested without deploying. Node.js 22 is used by CI. The output also works under a project subpath.

Browser smoke and automated accessibility checks: run `npm exec -- playwright-core install chromium --only-shell`, start `npm run preview -- --port 4174`, then run `npm run test:browser`. An existing Chromium can be used by setting `CHROMIUM_BIN`.

## Explore

- Choose **සිංහල / English**. Sinhala is the first-visit default; preferences are stored only in the browser.
- Use the timeline and relationship filters, or the keyboard-friendly entity list. `/` or `Ctrl/⌘+K` focuses bilingual search.
- A path uses recorded connections, not inferred kinship. You can restrict traversal to the recorded direction; reverse traversal is clearly marked. Chapter and broad place/dynasty membership edges cannot create misleading lineage shortcuts.
- **Ask the graph** supports author/builder, dynasty, immediate recorded family, and succession questions. Replies are computed locally, and unsupported questions return no answer. There is no hosted LLM, telemetry, or API key. The pure TypeScript query layer can be extended without transmitting user questions.
- Select a chapter link to compare the claim against the source. Node and edge biographies are editorial paraphrases, not quotations.

## Data and sources

- `data/mahavamsa-kg.json`: JSON-LD-compatible property graph with bilingual typed nodes, directed typed edges and per-claim citations. See `src/graph.ts` for the TypeScript contracts and `docs/ARCHITECTURE.md` for design decisions.
- Primary foundation: [Mahāvaṃsa, Wilhelm Geiger and Mabel Haynes Bode, 1912 Pali Text Society edition](https://archive.org/details/mahavamsagreatch00geigrich), with chapter-linked page scans and selected transcriptions. Later coverage, where included, is identified separately as **Cūḷavaṃsa**.
- Chronicle assertions, traditional dates, corroborated facts, and editorial dynastic groupings are not the same kind of evidence. Unknown reign years remain null; many dates are approximate or contested. Coverage is curated rather than exhaustive.
- React, TypeScript, Vite, Tailwind CSS, and Cytoscape.js (Dagre and force layouts). Nodes and edges are validated in CI; the UI also offers a text-based route for keyboard and assistive-technology users. This is not a claim of formal WCAG conformance certification.
