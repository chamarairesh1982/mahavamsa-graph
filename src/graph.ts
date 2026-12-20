export type Lang = "si" | "en";
export type NodeType =
  | "Monarch"
  | "Dynasty"
  | "Capital"
  | "Monument"
  | "HistoricalEvent"
  | "SourceChapter"
  | "RoyalFigure"
  | "HistoricalPerson";
export type Relation =
  | "SUCCEEDED_BY"
  | "SON_OF"
  | "DAUGHTER_OF"
  | "SIBLING_OF"
  | "MARRIED_TO"
  | "BELONGS_TO_DYNASTY"
  | "RULED_FROM"
  | "BUILT"
  | "USURPED"
  | "DEFEATED"
  | "CITED_IN"
  | "PATRONIZED"
  | "OCCURRED_DURING"
  | "FOUGHT_IN"
  | "PLANTED_DURING"
  | "PARTICIPATED_IN"
  | "ESTABLISHED_AT";
export type Citation = {
  work: string;
  chapter: number;
  url: string;
  locator?: string;
};
export type Entity = {
  id: string;
  type: NodeType;
  name_si: string;
  name_en: string;
  aliases?: string[];
  bio_si: string;
  bio_en: string;
  reign_start?: number | null;
  reign_end?: number | null;
  dynasty_id?: string | null;
  capital_id?: string | null;
  mahavamsa_chapters: number[];
  confidence_level: string;
  citations: Citation[];
};
export type Edge = {
  id: string;
  source: string;
  target: string;
  type: Relation;
  label_si: string;
  label_en: string;
  citations: Citation[];
  confidence_level: string;
  citation: Citation & { si: string; en: string };
  evidence_type: "explicit" | "inferred";
  quote_summary_si: string;
  quote_summary_en: string;
};
export type Graph = { "@context": object; nodes: Entity[]; edges: Edge[] };
export const name = (n: Entity, lang: Lang) =>
  lang === "si" ? n.name_si : n.name_en;
export const family = ["SON_OF", "DAUGHTER_OF", "SIBLING_OF", "MARRIED_TO"];
export const groups: Record<string, string[]> = {
  family,
  succession: ["SUCCEEDED_BY", "USURPED"],
  building: ["BUILT", "PATRONIZED", "PLANTED_DURING"],
  conflict: ["DEFEATED", "FOUGHT_IN"],
  events: ["OCCURRED_DURING", "PARTICIPATED_IN"],
  places: ["RULED_FROM", "ESTABLISHED_AT"],
  dynasty: ["BELONGS_TO_DYNASTY"],
  sources: ["CITED_IN"],
};
export const colours: Record<NodeType, string> = {
  Monarch: "#8C3B2B",
  Dynasty: "#75572D",
  Capital: "#1E3A5F",
  Monument: "#456652",
  HistoricalEvent: "#654767",
  SourceChapter: "#54504a",
  RoyalFigure: "#9a614b",
  HistoricalPerson: "#366663",
};
export const normal = (x: string) =>
  x
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/gu, "")
    .replace(/[a-z\u00c0-\u024f\u1e00-\u1eff]+/gu, (m) =>
      m.normalize("NFD").replace(/\p{M}/gu, ""),
    )
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const variants = (n: Entity) =>
  [n.name_en, n.name_si, n.id, ...(n.aliases ?? [])]
    .map(normal)
    .filter(Boolean);
export function matchScore(n: Entity, q: string) {
  if (!q) return 0;
  return Math.max(
    0,
    ...variants(n).map((a) =>
      a === q
        ? 100
        : a.startsWith(q)
          ? 85
          : a.includes(q)
            ? 72
            : q.includes(a) && a.length >= 4
              ? 65
              : q.length >= 4 &&
                  q.length <= 24 &&
                  a.length <= 42 &&
                  distance(a, q) <= 1
                ? 55
                : 0,
    ),
  );
}
function distance(a: string, b: string) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const n = [i + 1];
    for (let j = 0; j < b.length; j++)
      n.push(Math.min(n[j] + 1, p[j + 1] + 1, p[j] + Number(a[i] !== b[j])));
    p = n;
  }
  return p[b.length];
}
export function search(graph: Graph, query: string) {
  const q = normal(query);
  return graph.nodes
    .map((n) => ({ n, s: matchScore(n, q) }))
    .filter((x) => x.s)
    .sort((a, b) => b.s - a.s || a.n.name_en.localeCompare(b.n.name_en))
    .map((x) => x.n);
}
export type Hop = { from: string; to: string; edge: Edge; reverse: boolean };
export function path(
  edges: Edge[],
  start: string,
  end: string,
  directed = false,
): Hop[] | null {
  if (!start || !end) return null;
  if (start === end) return [];
  const adj = new Map<string, Hop[]>();
  for (const edge of edges) {
    if (
      edge.type === "CITED_IN" ||
      (["BELONGS_TO_DYNASTY", "RULED_FROM"].includes(edge.type) &&
        ![start, end].includes(edge.target))
    )
      continue;
    for (const h of [
      { from: edge.source, to: edge.target, edge, reverse: false },
      ...(!directed
        ? [{ from: edge.target, to: edge.source, edge, reverse: true }]
        : []),
    ]) {
      if (!adj.has(h.from)) adj.set(h.from, []);
      adj.get(h.from)!.push(h);
    }
  }
  const prev = new Map<string, Hop | null>([[start, null]]);
  const costs = new Map([[start, 0]]),
    inferences = new Map([[start, 0]]),
    frontier = new Set([start]);
  while (frontier.size) {
    const at = [...frontier].sort(
      (a, b) =>
        costs.get(a)! - costs.get(b)! ||
        inferences.get(a)! - inferences.get(b)! ||
        a.localeCompare(b),
    )[0];
    frontier.delete(at);
    if (at === end) {
      const result: Hop[] = [];
      for (let hop = prev.get(end); hop; hop = prev.get(hop.from))
        result.unshift(hop);
      return result;
    }
    for (const hop of adj.get(at) ?? []) {
      const weight =
        1 +
        (hop.edge.evidence_type === "inferred" ? 1 : 0) +
        (hop.reverse ? 0.15 : 0) +
        (["OCCURRED_DURING", "FOUGHT_IN", "PARTICIPATED_IN"].includes(
          hop.edge.type,
        )
          ? 0.15
          : 0);
      const next = costs.get(at)! + weight;
      const count =
        inferences.get(at)! + Number(hop.edge.evidence_type === "inferred");
      const previous = costs.get(hop.to) ?? Infinity;
      if (
        next > previous ||
        (next === previous && (inferences.get(hop.to) ?? Infinity) <= count)
      )
        continue;
      costs.set(hop.to, next);
      inferences.set(hop.to, count);
      prev.set(hop.to, hop);
      frontier.add(hop.to);
    }
  }
  return null;
}
export type Answer = {
  kind:
    | "builder"
    | "dynasty"
    | "lineage"
    | "successor"
    | "entities"
    | "unknown";
  ids: string[];
  edges: Edge[];
};
export function answer(g: Graph, query: string): Answer {
  const q = normal(query),
    ranked = search(g, query);
  const embedded = g.nodes
    .map((n) => ({
      n,
      a: Math.max(
        0,
        ...variants(n)
          .filter(
            (a) => a.length >= 3 && (" " + q + " ").includes(" " + a + " "),
          )
          .map((a) => a.length),
      ),
    }))
    .filter((x) => x.a)
    .sort((a, b) => b.a - a.a)
    .map((x) => x.n);
  const entity = (type: NodeType) =>
    embedded.find((n) => n.type === type) ??
    ranked.find((n) => n.type === type);
  const edges = (
    kind: Answer["kind"],
    es: Edge[],
    f: (e: Edge) => string,
  ): Answer => ({ kind, ids: [...new Set(es.map(f))], edges: es });
  if (/\b(built|build|builtby|builder)\b|හැදුව|ඉදිකළ|ඉදිකල|කරවූ/.test(q)) {
    const n = entity("Monument");
    return edges(
      "builder",
      g.edges.filter((e) => e.type === "BUILT" && e.target === n?.id),
      (e) => e.source,
    );
  }
  if (/\b(dynasty|kings|rulers)\b|වංශය|රජවරු/.test(q) && entity("Dynasty")) {
    const n = entity("Dynasty");
    const related = g.nodes
      .filter(
        (x) =>
          x.type === "Dynasty" &&
          normal(x.name_en).split(" ")[0] === normal(n!.name_en).split(" ")[0],
      )
      .map((x) => x.id);
    return edges(
      "dynasty",
      g.edges.filter(
        (e) => e.type === "BELONGS_TO_DYNASTY" && related.includes(e.target),
      ),
      (e) => e.source,
    );
  }
  if (
    /\b(lineage|family|parent|ancestry|descendants)\b|පරම්පරාව|පවුල|පියා|මව/.test(
      q,
    )
  ) {
    const n = entity("Monarch") ?? entity("RoyalFigure");
    return edges(
      "lineage",
      g.edges.filter(
        (e) =>
          family.includes(e.type) && (e.source === n?.id || e.target === n?.id),
      ),
      (e) => (e.source === n?.id ? e.target : e.source),
    );
  }
  if (/\b(successor|succeeded|after)\b|පසු රජ|අනුප්‍රාප්තිකයා/.test(q)) {
    const n = entity("Monarch");
    return edges(
      "successor",
      g.edges.filter((e) => e.type === "SUCCEEDED_BY" && e.source === n?.id),
      (e) => e.target,
    );
  }
  if (ranked.length && matchScore(ranked[0], q) >= 55)
    return {
      kind: "entities",
      ids: ranked.slice(0, 8).map((n) => n.id),
      edges: [],
    };
  return { kind: "unknown", ids: [], edges: [] };
}
