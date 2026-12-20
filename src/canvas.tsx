import { useEffect, useRef, useState } from "react";
import cytoscape, {
  type Core,
  type ElementDefinition,
  type LayoutOptions,
} from "cytoscape";
import dagre from "cytoscape-dagre";
import { colours, name, type Entity, type Edge, type Lang } from "./graph";
import { copy } from "./strings";
cytoscape.use(dagre);
export type Mode = "network" | "hierarchy" | "timeline";
export function Canvas({
  nodes,
  edges,
  mode,
  lang,
  focus,
  marked,
  markedEdges,
  onPick,
  dark,
}: {
  nodes: Entity[];
  edges: Edge[];
  mode: Mode;
  lang: Lang;
  focus: string | null;
  marked: string[];
  markedEdges: string[];
  onPick: (id: string) => void;
  dark: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    cy = useRef<Core | null>(null),
    pick = useRef(onPick),
    [ok, setOk] = useState(true);
  pick.current = onPick;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items: ElementDefinition[] = [
      ...nodes.map((n) => ({
        data: {
          id: n.id,
          label: name(n, lang),
          colour: colours[n.type],
          group: n.type,
        },
      })),
      ...edges.map((e) => ({
        data: { id: e.id, source: e.source, target: e.target, rel: e.type },
      })),
    ];
    try {
      const c = cytoscape({
        container: el,
        elements: items,
        style: [
          {
            selector: "node",
            style: {
              "background-color": "data(colour)",
              label: "data(label)",
              "font-family": "Noto Sans Sinhala, sans-serif",
              "font-size": 11,
              "min-zoomed-font-size": 7,
              "text-wrap": "wrap",
              "text-max-width": "96px",
              "text-margin-y": 6,
              "text-valign": "bottom",
              color: dark ? "#f3ebda" : "#26231e",
              width: 19,
              height: 19,
            },
          },
          {
            selector: 'node[group = "Dynasty"]',
            style: { shape: "round-rectangle", width: 24, height: 24 },
          },
          { selector: 'node[group = "Capital"]', style: { shape: "diamond" } },
          {
            selector: 'node[group = "Monument"]',
            style: { shape: "triangle" },
          },
          {
            selector: "edge",
            style: {
              "curve-style": "bezier",
              "line-color": dark ? "#9c8c71" : "#887951",
              "target-arrow-color": dark ? "#9c8c71" : "#887951",
              "target-arrow-shape": "triangle",
              width: 1.25,
              opacity: 0.56,
            },
          },
          { selector: ".muted", style: { opacity: 0.18, "text-opacity": 0 } },
          {
            selector: "node.hot",
            style: {
              "border-color": dark ? "#F2C374" : "#754c18",
              "border-width": 3,
            },
          },
          {
            selector: "edge.hot",
            style: {
              width: 3,
              "line-color": dark ? "#F2C374" : "#754c18",
              "target-arrow-color": dark ? "#F2C374" : "#754c18",
              opacity: 1,
            },
          },
        ],
        layout: { name: "preset" },
        minZoom: 0.14,
        maxZoom: 3,
        wheelSensitivity: 0.22,
      });
      cy.current = c;
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (mode === "timeline") {
        const monarchs = nodes
          .filter((n) => n.type === "Monarch" && Number.isFinite(n.reign_start))
          .sort((a, b) => (a.reign_start ?? 0) - (b.reign_start ?? 0));
        const dates = monarchs.map((n) => n.reign_start!);
        const lo = dates[0] ?? 0,
          hi = dates.at(-1) ?? lo;
        const pins = new Map(
          monarchs.map((n, i) => [
            n.id,
            {
              x:
                ((n.reign_start! - lo) / Math.max(hi - lo, 1)) *
                Math.max(680, monarchs.length * 36),
              y: (i % 4) * 80,
            },
          ]),
        );
        let i = 0;
        c.nodes().forEach((n) => {
          n.position(
            pins.get(n.id()) ?? {
              x: (i % 11) * 120,
              y: 360 + Math.floor(i++ / 11) * 75,
            },
          );
        });
        c.fit(c.elements(), 36);
      } else if (mode === "hierarchy") {
        const main = c
          .elements()
          .filter(
            (e) =>
              e.isNode() ||
              ["SUCCEEDED_BY", "BELONGS_TO_DYNASTY"].includes(e.data("rel")),
          );
        main
          .layout({
            name: "dagre",
            rankDir: "LR",
            nodeSep: 37,
            rankSep: 80,
            padding: 42,
            fit: true,
          } as LayoutOptions)
          .run();
      } else
        c.layout({
          name: "cose",
          animate: false,
          fit: true,
          padding: 38,
          idealEdgeLength: 75,
          nodeOverlap: 15,
          randomize: true,
        }).run();
      c.on("tap", "node", (e) => pick.current(e.target.id()));
      setOk(true);
      const observer = new ResizeObserver(() => c.resize());
      observer.observe(el);
      c.on("mouseover", "node", () => (el.style.cursor = "pointer"));
      c.on("mouseout", "node", () => (el.style.cursor = "grab"));
      el.dataset.motion = reduced ? "reduced" : "full";
      return () => {
        observer.disconnect();
        c.destroy();
        cy.current = null;
      };
    } catch {
      setOk(false);
      return;
    }
  }, [nodes, edges, mode, lang, dark]);
  useEffect(() => {
    const c = cy.current;
    if (!c) return;
    c.elements().removeClass("muted hot");
    if (!focus && !marked.length) return;
    const active = new Set(marked),
      hotEdges = new Set(markedEdges);
    const n = focus ? c.getElementById(focus) : null;
    if (n?.length) {
      active.add(focus!);
      if (!marked.length) {
        n.neighborhood("node").forEach((k) => {
          active.add(k.id());
        });
        n.connectedEdges().forEach((e) => {
          hotEdges.add(e.id());
        });
      }
    }
    c.nodes().forEach((k) => {
      k.addClass(active.has(k.id()) ? "hot" : "muted");
    });
    c.edges().forEach((k) => {
      k.addClass(hotEdges.has(k.id()) ? "hot" : "muted");
    });
    const subset = c.nodes().filter((x) => active.has(x.id()));
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 300;
    if (n?.length && !marked.length) {
      if (ms)
        c.animate(
          { center: { eles: n }, zoom: Math.max(0.72, c.zoom()) },
          { duration: ms },
        );
      else {
        c.center(n);
        c.zoom(Math.max(0.72, c.zoom()));
      }
    } else if (subset.length) {
      if (ms)
        c.animate({ fit: { eles: subset, padding: 60 } }, { duration: ms });
      else c.fit(subset, 60);
    }
  }, [focus, marked, markedEdges, nodes, edges, mode, lang, dark]);
  const t = copy[lang];
  const zoom = (m: number) => {
    const c = cy.current;
    if (c)
      c.zoom({
        level: c.zoom() * m,
        renderedPosition: { x: c.width() / 2, y: c.height() / 2 },
      });
  };
  return (
    <div className="graph-stage">
      <div aria-hidden="true" className="graph" ref={ref} />
      {!ok && <p className="graph-fallback">{t.listHint}</p>}
      <div className="zooms">
        <button aria-label={t.zoomOut} onClick={() => zoom(0.78)}>
          −
        </button>
        <button aria-label={t.zoomIn} onClick={() => zoom(1.28)}>
          +
        </button>
        <button onClick={() => cy.current?.fit(undefined, 40)}>{t.fit}</button>
      </div>
    </div>
  );
}
