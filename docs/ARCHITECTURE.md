# Architecture

1. Curate the chronicle as a bilingual directed property graph with JSON-LD identifiers, separate chapter receipts and explicit confidence; dates are nullable and no family/succession link is inferred by the UI.
2. Build a static React + TypeScript explorer: Cytoscape network, chronology and a succession hierarchy, with a keyboard-equivalent entity list, filters and a citation inspector.
3. Route local questions through explicit intents and graph traversal; refuse unsupported questions rather than complete them with guesses. No server, API key or analytics.
4. Validate reference integrity and exercise real discovery flows before shipping the same built artifact through GitHub Actions and Pages.

## 3D and evidentiary model

The initial module delays the 3D renderer until the explorer is mounted. The scene
uses directed navigation, spatial clusters and collision-filtered visual labels.
A 2D network fallback and equivalent HTML entity list remain available.

The build-time validator emits interface statistics from the exact graph being
shipped. Provenance-only links never count as historical relationships or shortcut
a lineage route. Path finding uses positive weights: 1 per step, +1 for an inferred
link, +0.15 for reverse traversal and +0.15 for event traversal. The interface
always displays the recorded direction and source. The methodology view uses a
hash route and leaves graph state mounted.
