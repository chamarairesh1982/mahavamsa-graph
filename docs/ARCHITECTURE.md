# Architecture

1. Curate the chronicle as a bilingual directed property graph with JSON-LD identifiers, separate chapter receipts and explicit confidence; dates are nullable and no family/succession link is inferred by the UI.
2. Build a static React + TypeScript explorer: Cytoscape network, chronology and a succession hierarchy, with a keyboard-equivalent entity list, filters and a citation inspector.
3. Route local questions through explicit intents and graph traversal; refuse unsupported questions rather than complete them with guesses. No server, API key or analytics.
4. Validate reference integrity and exercise real discovery flows before shipping the same built artifact through GitHub Actions and Pages.
