import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const p = new URL(process.argv[2] ?? "data/mahavamsa-kg.json", root);
const graph = JSON.parse(fs.readFileSync(p, "utf8"));
const es = [],
  ids = new Set(),
  historical = new Map(),
  degree = new Map(),
  edges = new Set(),
  triples = new Set();
const sin = /[\u0d80-\u0dff]/u;
const nonblank = (x) =>
  typeof x === "string" && x.trim().length > 0 && x.trim() !== "—";
const bilingual = (si, en) =>
  nonblank(si) && sin.test(si) && nonblank(en) && /[A-Za-z]/u.test(en);
const url = (x) => {
  try {
    return new URL(x).protocol === "https:";
  } catch {
    return false;
  }
};
for (const n of graph.nodes) {
  if (!nonblank(n.id) || ids.has(n.id))
    es.push("Invalid or duplicate node ID: " + n.id);
  ids.add(n.id);
  degree.set(n.id, 0);
  if (n.type !== "SourceChapter") historical.set(n.id, 0);
  if (!bilingual(n.name_si, n.name_en))
    es.push(n.id + " lacks bilingual labels");
}
const adjacency = new Map([...historical.keys()].map((id) => [id, []]));
const relations = new Map(),
  chapters = new Set();
let explicit = 0,
  inferred = 0,
  navigation = 0;
for (const e of graph.edges) {
  if (!nonblank(e.id) || edges.has(e.id))
    es.push("Invalid or duplicate edge ID: " + e.id);
  edges.add(e.id);
  const triple = [e.source, e.type, e.target].join("\x1f");
  if (triples.has(triple)) es.push("Duplicate directed relation: " + e.id);
  triples.add(triple);
  if (e.source === e.target) es.push("Self-loop: " + e.id);
  for (const id of [e.source, e.target]) {
    if (!ids.has(id)) es.push("Unknown endpoint in " + e.id + ": " + id);
    else degree.set(id, (degree.get(id) ?? 0) + 1);
    if (e.type !== "CITED_IN" && historical.has(id))
      historical.set(id, (historical.get(id) ?? 0) + 1);
  }
  if (
    !bilingual(e.label_si, e.label_en) ||
    !bilingual(e.quote_summary_si, e.quote_summary_en)
  )
    es.push(e.id + " lacks bilingual labels or evidence summaries");
  const c = e.citation;
  if (
    !c ||
    !bilingual(c.si, c.en) ||
    !url(c.url) ||
    !nonblank(c.work) ||
    !nonblank(c.locator) ||
    !Number.isInteger(c.chapter) ||
    c.chapter < 1 ||
    !Array.isArray(e.citations) ||
    !e.citations.some(
      (x) => x.work === c.work && x.chapter === c.chapter && x.url === c.url,
    )
  )
    es.push(e.id + " lacks a matching bilingual chapter/section receipt");
  if (!["explicit", "inferred"].includes(e.evidence_type))
    es.push(e.id + " lacks a valid evidence type");
  if (e.type === "CITED_IN") navigation++;
  else {
    if (adjacency.has(e.source) && adjacency.has(e.target)) {
      adjacency.get(e.source).push(e.target);
      adjacency.get(e.target).push(e.source);
    }
    if (e.evidence_type === "explicit") explicit++;
    else if (e.evidence_type === "inferred") inferred++;
    if (c?.work === "Mahavamsa" || c?.work === "Culavamsa")
      chapters.add(c.work + ":" + c.chapter);
  }
  relations.set(e.type, {
    type: e.type,
    si: e.label_si,
    en: e.label_en,
    id: e.id,
    source: e.source,
    target: e.target,
  });
}
for (const [id, n] of degree) if (n === 0) es.push("Zero-degree node: " + id);
for (const [id, n] of historical)
  if (n === 0)
    es.push("Historical node has no non-citation relationship: " + id);
const seen = new Set();
let components = 0;
for (const id of adjacency.keys())
  if (!seen.has(id)) {
    components++;
    const todo = [id];
    seen.add(id);
    for (let i = 0; i < todo.length; i++)
      for (const next of adjacency.get(todo[i]))
        if (!seen.has(next)) {
          seen.add(next);
          todo.push(next);
        }
  }
if (components !== 1)
  es.push(
    "Expected one connected component among historical entities, found " +
      components,
  );
if (es.length) {
  console.error(es.join("\n"));
  process.exitCode = 1;
} else {
  const report = {
    status: "passed",
    nodes: graph.nodes.length,
    visibleNodes: historical.size,
    edges: graph.edges.length,
    relationships: explicit + inferred,
    explicit,
    inferred,
    navigation,
    chapters: chapters.size,
    orphanNodes: 0,
    components,
    relations: [...relations.values()].sort((a, b) =>
      a.type.localeCompare(b.type),
    ),
  };
  console.log(JSON.stringify(report, null, 2));
  if (!process.argv[2]) {
    const dir = new URL(".generated/", root);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      new URL("kg-audit.json", dir),
      JSON.stringify(report, null, 2) + "\n",
    );
  }
}
