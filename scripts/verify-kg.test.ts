import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import source from "../data/mahavamsa-kg.json";
test("Release validator rejects an orphan, bad endpoints, missing receipts and duplicate IDs", () => {
  const graph = structuredClone(source);
  const edge = graph.edges[0];
  graph.nodes.push(
    { ...graph.nodes[0], id: "orphan-fixture" },
    structuredClone(graph.nodes[1]),
  );
  graph.edges.push({
    ...edge,
    id: "unknown-fixture",
    source: "nonexistent-fixture",
  });
  graph.edges.push({ ...edge, id: "self-fixture", target: edge.source });
  const broken = { ...edge } as Partial<typeof edge>;
  delete broken.citation;
  delete broken.evidence_type;
  graph.edges[0] = broken as typeof edge;
  const dir = mkdtempSync(join(tmpdir(), "mah-verify-"));
  try {
    const file = join(dir, "bad.json");
    writeFileSync(file, JSON.stringify(graph));
    const run = spawnSync(
      process.execPath,
      ["scripts/verify-kg.mjs", pathToFileURL(file).href],
      { encoding: "utf8" },
    );
    assert.equal(run.status, 1);
    for (const needle of [
      /duplicate node ID/i,
      /unknown endpoint/i,
      /self-loop/i,
      /missing|lacks a matching/i,
      /evidence type/i,
      /zero-degree node/i,
    ])
      assert.match(run.stderr, needle);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
