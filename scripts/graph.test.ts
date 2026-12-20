import { test } from "node:test";
import assert from "node:assert/strict";
import raw from "../data/mahavamsa-kg.json";
import {
  answer,
  normal,
  path,
  search,
  type Citation,
  type Edge,
  type Graph,
} from "../src/graph.ts";
const g = raw as unknown as Graph;
const ids = new Set(g.nodes.map((n) => n.id));
const si = /[\u0d80-\u0dff]/u;
const rel = new Set([
  "SUCCEEDED_BY",
  "SON_OF",
  "DAUGHTER_OF",
  "SIBLING_OF",
  "MARRIED_TO",
  "BELONGS_TO_DYNASTY",
  "RULED_FROM",
  "BUILT",
  "USURPED",
  "DEFEATED",
  "CITED_IN",
  "PATRONIZED",
  "OCCURRED_DURING",
  "FOUGHT_IN",
  "PLANTED_DURING",
  "PARTICIPATED_IN",
  "ESTABLISHED_AT",
]);
function citations(c: Citation[]) {
  assert.ok(c.length);
  for (const x of c) {
    assert.ok(x.work.trim());
    assert.ok(x.chapter > 0 && Number.isInteger(x.chapter));
    assert.equal(new URL(x.url).protocol, "https:");
  }
}
test("JSON-LD context, unique ASCII entity and edge IDs", () => {
  assert.equal(typeof g["@context"], "object");
  assert.ok(g.nodes.length > 25);
  assert.equal(ids.size, g.nodes.length);
  const e = g.edges.map((x) => x.id);
  assert.equal(new Set(e).size, e.length);
  for (const key of [...ids, ...e])
    assert.match(key, /^[a-z0-9][a-z0-9_:.-]*$/i);
});
test("Entities have bilingual names, bios, citations and applicable valid metadata references", () => {
  for (const n of g.nodes) {
    assert.match(n.name_si, si, n.id);
    assert.ok(n.name_en.trim(), n.id);
    assert.match(n.bio_si, si, n.id);
    assert.ok(n.bio_en.trim(), n.id);
    assert.ok(n.confidence_level, n.id);
    citations(n.citations);
    for (const v of [n.dynasty_id, n.capital_id])
      if (v) assert.ok(ids.has(v), n.id + ":" + v);
    if (n.reign_start != null && n.reign_end != null)
      assert.ok(n.reign_start <= n.reign_end, n.id);
  }
});
test("Typed edge endpoints, translated labels and source receipts", () => {
  const triples = new Set();
  for (const e of g.edges) {
    assert.ok(rel.has(e.type), e.id);
    assert.ok(
      ids.has(e.source) && ids.has(e.target) && e.source !== e.target,
      e.id,
    );
    assert.match(e.label_si, si, e.id);
    assert.ok(e.label_en.trim(), e.id);
    citations(e.citations);
    const k = [e.source, e.type, e.target].join(":");
    assert.ok(!triples.has(k), e.id);
    triples.add(k);
  }
});
test("Normalisation does not strip Sinhala vowel signs and Pāli diacritics do not obstruct search", () => {
  assert.equal(normal("Mahāvaṃsa"), "mahavamsa");
  assert.equal(normal("දුටුගැමුණු"), "දුටුගැමුණු");
  assert.ok(search(g, "විජය").some((n) => n.type === "Monarch"));
  assert.ok(search(g, "Vijaya").some((n) => n.type === "Monarch"));
});
test("English and Sinhala builder questions agree and retain the recorded claim", () => {
  for (const q of ["Who built Ruwanwelisaya?", "රුවන්වැලිසෑය ඉදිකළේ කවුද?"]) {
    const a = answer(g, q);
    assert.equal(a.kind, "builder");
    assert.ok(a.ids.length, q);
    assert.ok(
      a.edges.every((e) => e.type === "BUILT" && e.citations.length),
      q,
    );
  }
});
test("Dutugemunu family and Lambakanna questions resolve graph claims", () => {
  const a = answer(g, "දුටුගැමුණු රජුගේ පරම්පරාව");
  assert.ok(a.ids.length);
  assert.equal(a.kind, "lineage");
  const d = answer(g, "Show all Lambakanna kings");
  assert.equal(d.kind, "dynasty");
  assert.ok(d.ids.length > 1);
});
test("Unindexed questions do not manufacture an answer", () => {
  assert.equal(
    answer(g, "What is tomorrow’s Bristol weather?").kind,
    "unknown",
  );
});
test("Paths preserve provenance and direction; broad dynasty/capital groupings do not create fake lineage", () => {
  const es = [
    { id: "a-b", source: "a", target: "b", type: "SUCCEEDED_BY" },
    { id: "b-c", source: "b", target: "c", type: "SUCCEEDED_BY" },
    { id: "a-d", source: "a", target: "d", type: "RULED_FROM" },
    { id: "c-d", source: "c", target: "d", type: "RULED_FROM" },
  ] as Edge[];
  assert.equal(path(es, "a", "c", true)?.length, 2);
  assert.equal(path(es, "c", "a", true), null);
  assert.ok(path(es, "c", "a")?.every((h) => h.reverse));
  assert.equal(path(es, "a", "d")?.length, 1);
  assert.deepEqual(path(es, "a", "a"), []);
});

test("Vijaya to Dutugemunu path uses cited succession and family claims, not chapter or dynasty hubs", () => {
  const result = path(g.edges, "vijaya", "dutugemunu");
  assert.ok(result?.length);
  assert.ok(result!.some((h) => h.to === "ummadacitta"));
  assert.ok(
    result!.every(
      (h) =>
        h.edge.citations.length &&
        !["CITED_IN", "BELONGS_TO_DYNASTY", "RULED_FROM"].includes(h.edge.type),
    ),
  );
  assert.equal(path(g.edges, "vijaya", "dutugemunu", true), null);
});

test("Weighted paths prefer two explicit steps to a single inferred shortcut at equal or lower evidence cost", () => {
  const mk = (
    id: string,
    source: string,
    target: string,
    evidence_type: "explicit" | "inferred",
  ) => ({ id, source, target, evidence_type, type: "SUCCEEDED_BY" }) as Edge;
  const p = path(
    [
      mk("i", "a", "c", "inferred"),
      mk("1", "a", "b", "explicit"),
      mk("2", "b", "c", "explicit"),
    ],
    "a",
    "c",
    true,
  );
  assert.ok(p);
  assert.equal(p.length, 2);
  assert.ok(p.every((h) => h.edge.evidence_type === "explicit"));
});
