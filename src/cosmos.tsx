import { useEffect, useRef, useState } from "react";
import type {
  ForceGraph3DInstance,
  LinkObject,
  NodeObject,
} from "3d-force-graph";
import type { Mesh, MeshPhongMaterial, Sprite, Vector3 } from "three";
import { colours, name, type Edge, type Entity, type Lang } from "./graph";
import "./cosmos.css";

type Props = {
  nodes: Entity[];
  edges: Edge[];
  lang: Lang;
  focus: string | null;
  marked: string[];
  markedEdges: string[];
  onPick: (id: string) => void;
  dark: boolean;
  flightTarget?: string | null;
  onWebGLUnavailable?: () => void;
};
type Node = Entity & NodeObject;
type Link = Omit<Edge, "source" | "target"> &
  LinkObject<Node> & { sourceId: string; targetId: string };
type Viewer = ForceGraph3DInstance<Node, Link>;
type Orbit = {
  target: Vector3;
  autoRotate: boolean;
  autoRotateSpeed: number;
  minDistance: number;
  maxDistance: number;
};
type Box = { left: number; top: number; right: number; bottom: number };
type Controls = {
  fit?: () => void;
  zoom?: (scale: number) => void;
  focus?: () => void;
  style?: () => void;
  orbit?: (on: boolean) => void;
  invalidate?: () => void;
};
const Gold = "#e8b962",
  Pearl = "#fff3d6",
  mutedLine = "#777284";
const dynastyPalette = [
  "#d6a359",
  "#b799d7",
  "#e9a283",
  "#74c9ba",
  "#829fde",
  "#d9849c",
  "#9cbc75",
  "#9dadbf",
];
const noDirection = new Set(["SIBLING_OF", "MARRIED_TO"]);
const relationColour = (e: Edge["type"]) =>
  e === "SUCCEEDED_BY" || e === "USURPED"
    ? "#cfa564"
    : e === "BUILT"
      ? "#72b5a4"
      : e === "RULED_FROM"
        ? "#869fc9"
        : e === "DEFEATED"
          ? "#d28e86"
          : e === "CITED_IN"
            ? "#8a8197"
            : "#b69b92";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const anim = (ms: number) => (reduced() ? 0 : ms);
const pos = (n?: Node): n is Node & { x: number; y: number; z: number } =>
  !!n &&
  typeof n.x === "number" &&
  Number.isFinite(n.x) &&
  typeof n.y === "number" &&
  Number.isFinite(n.y) &&
  typeof n.z === "number" &&
  Number.isFinite(n.z);
const rank = (n: Entity) =>
  n.type === "Dynasty"
    ? 5
    : n.type === "Monarch"
      ? 4
      : n.type === "Capital"
        ? 3
        : n.type === "Monument"
          ? 2
          : n.type === "SourceChapter"
            ? 0
            : 1;
const radius = (n: Entity) =>
  n.type === "Dynasty"
    ? 6.5
    : n.type === "Monarch"
      ? 4.6
      : n.type === "Capital"
        ? 4.2
        : n.type === "SourceChapter"
          ? 1.9
          : 3.45;
const overlap = (a: Box, b: Box) =>
  a.left < b.right + 4 &&
  a.right + 4 > b.left &&
  a.top < b.bottom + 4 &&
  a.bottom + 4 > b.top;
const movement = [
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [0, 1, 1],
  [0, -1, 1],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, 1],
  [-1, -1, 1],
] as const;

const strings = {
  en: {
    graph: "Interactive 3D historical graph",
    preparing: "Preparing the 3D graph…",
    fallback:
      "3D rendering is not available in this browser. Switch to the accessible 2D graph to continue.",
    fit: "Fit graph",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    orbit: "Start rotation",
    pause: "Pause rotation",
    controls: "3D graph controls",
    hint: "Drag to orbit · Scroll or pinch to zoom",
  },
  si: {
    graph: "අන්තර්ක්‍රියාකාරී ත්‍රිමාණ ඉතිහාස සිතියම",
    preparing: "ත්‍රිමාණ සිතියම සූදානම් කරමින්…",
    fallback:
      "මෙම බ්‍රවුසරයේ ත්‍රිමාණ සිතියම ලබාගත නොහැක. ඉදිරියට යාමට ද්විමාන සිතියම තෝරන්න.",
    fit: "මුළු සිතියම පෙන්වන්න",
    zoomIn: "විශාල කරන්න",
    zoomOut: "කුඩා කරන්න",
    orbit: "භ්‍රමණය අරඹන්න",
    pause: "භ්‍රමණය නවත්වන්න",
    controls: "ත්‍රිමාණ සිතියම් පාලක",
    hint: "හරවන්න ඇදගෙන යන්න · විශාලත්වයට ඇඟිලි දෙකක් හෝ ස්ක්‍රෝල් කරන්න",
  },
} satisfies Record<Lang, Record<string, string>>;

export function Cosmos(props: Props) {
  const { nodes, edges, lang, dark, focus, marked, markedEdges, flightTarget } =
    props;
  const host = useRef<HTMLDivElement>(null),
    labels = useRef<HTMLDivElement>(null),
    tools = useRef<HTMLDivElement>(null);
  const live = useRef(props),
    actions = useRef<Controls>({});
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
      "loading",
    ),
    [orbit, setOrbit] = useState(false);
  live.current = props;
  const ui = strings[lang];

  useEffect(() => {
    const mounted = host.current;
    if (!mounted) return;
    const root: HTMLDivElement = mounted;
    let active = true,
      view: Viewer | null = null,
      observer: ResizeObserver | undefined;
    let frame = 0,
      last = 0,
      engineActive = true,
      update = true;
    let width = Math.max(1, root.clientWidth),
      height = Math.max(1, root.clientHeight);
    let cameraKey = "",
      previous = new Map<string, number>(),
      hovered: string | null = null;
    let focused = new Set<string>(),
      route = new Set<string>(),
      hotEdges = new Set<string>();
    let motionCheck: (() => void) | undefined;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const items = new Map<string, HTMLSpanElement>();
    const meshById = new Map<
      string,
      { solid: Mesh; ring?: Mesh; halo?: Sprite }
    >();
    const disposables: { dispose: () => void }[] = [];
    const local = new Map<string, Node>(nodes.map((n) => [n.id, { ...n }]));
    const links: Link[] = edges
      .filter((e) => local.has(e.source) && local.has(e.target))
      .map((e) => ({ ...e, sourceId: e.source, targetId: e.target }));
    const linkById = new Map(links.map((e) => [e.id, e]));
    const degree = new Map<string, number>();
    for (const e of links)
      for (const id of [e.sourceId, e.targetId])
        degree.set(id, (degree.get(id) ?? 0) + 1);
    const clans = [
      ...new Set(
        nodes.flatMap((n) =>
          n.type === "Dynasty" ? [n.id] : n.dynasty_id ? [n.dynasty_id] : [],
        ),
      ),
    ].sort();
    const positions = new Map<string, { x: number; y: number; z: number }>();
    const groupFor = (n: Entity) =>
      n.type === "Dynasty" ? n.id : n.dynasty_id;
    for (let i = 0; i < clans.length; i++) {
      const angle =
        clans.length === 1 ? 0 : (i / clans.length) * Math.PI * 2 - Math.PI / 2;
      const distance =
        clans.length > 1 ? Math.min(120, 57 + 10 * clans.length) : 0;
      positions.set(clans[i], {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance * 0.76,
        z: (i % 2 ? 1 : -1) * 13,
      });
    }
    const paletteFor = (n: Entity) => {
      const clan = groupFor(n),
        index = clan ? clans.indexOf(clan) : -1;
      return index >= 0 &&
        (n.type === "Dynasty" ||
          n.type === "Monarch" ||
          n.type === "RoyalFigure")
        ? dynastyPalette[index % dynastyPalette.length]
        : colours[n.type];
    };
    let hash = 6673;
    const rand = () => {
      hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
      return hash / 4294967296;
    };
    for (const n of [...local.values()].sort((a, b) =>
      a.id.localeCompare(b.id),
    )) {
      const c = positions.get(groupFor(n) ?? "");
      const extent = c ? (n.type === "Dynasty" ? 4 : 28) : 83;
      n.x = (c?.x ?? 0) + (rand() - 0.5) * extent;
      n.y = (c?.y ?? 0) + (rand() - 0.5) * extent;
      n.z = (c?.z ?? 0) + (rand() - 0.5) * extent;
    }
    function failure() {
      if (!active) return;
      setStatus("failed");
      live.current.onWebGLUnavailable?.();
    }
    setStatus("loading");
    void (async () => {
      try {
        const [{ default: Graph3D }, T] = await Promise.all([
          import("3d-force-graph"),
          import("three"),
        ]);
        if (!active) return;
        const GraphConstructor = Graph3D as unknown as {
          new (el: HTMLElement, cfg: object): Viewer;
        };
        const g = new GraphConstructor(root, {
          controlType: "orbit",
          rendererConfig: { alpha: true, antialias: true },
        });
        view = g;
        const renderer = g.renderer();
        renderer.setClearAlpha(0);
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
        renderer.domElement.addEventListener("webglcontextlost", failure, {
          once: true,
        });
        disposables.push({
          dispose: () =>
            renderer.domElement.removeEventListener(
              "webglcontextlost",
              failure,
            ),
        });
        const controls = g.controls() as Orbit;
        controls.autoRotateSpeed = 0.24;
        controls.minDistance = 27;
        controls.maxDistance = 4700;
        const sphere = new T.SphereGeometry(1, 26, 24),
          ring = new T.TorusGeometry(1, 0.039, 9, 42);
        const haloCanvas = document.createElement("canvas");
        haloCanvas.width = 64;
        haloCanvas.height = 64;
        const haloCtx = haloCanvas.getContext("2d");
        if (!haloCtx) throw Error("Canvas text rendering not available");
        const glow = haloCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
        glow.addColorStop(0, "rgba(255,255,255,.74)");
        glow.addColorStop(0.3, "rgba(255,255,255,.42)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        haloCtx.fillStyle = glow;
        haloCtx.fillRect(0, 0, 64, 64);
        const haloMap = new T.CanvasTexture(haloCanvas);
        const haloMat = new T.SpriteMaterial({
          map: haloMap,
          color: "#dcb56f",
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
          blending: T.AdditiveBlending,
        });
        const ringMat = new T.MeshBasicMaterial({
          color: Gold,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        disposables.push(sphere, ring, haloMap, haloMat, ringMat);
        const bright = new Map<string, MeshPhongMaterial>(),
          faint = new Map<string, MeshPhongMaterial>();
        let alpha = 1;
        const fill = (colour: string, dim: boolean) => {
          const cache = dim ? faint : bright;
          const existing = cache.get(colour);
          if (existing) return existing;
          const mat = new T.MeshPhongMaterial({
            color: colour,
            emissive: colour,
            emissiveIntensity: 0.18,
            shininess: 44,
            specular: "#e6d2ab",
            transparent: dim,
            opacity: dim ? alpha : 1,
            depthWrite: !dim,
          });
          disposables.push(mat);
          cache.set(colour, mat);
          return mat;
        };
        const light = new T.HemisphereLight("#f5e3c9", "#3d383d", 1.28);
        const key = new T.DirectionalLight("#fff2d7", 1.2);
        key.position.set(-30, 27, 42);
        g.lights([light, key]);
        const starData = new Float32Array(960);
        for (let i = 0; i < starData.length; i++)
          starData[i] = (rand() - 0.5) * 2550;
        const stars = new T.BufferGeometry();
        stars.setAttribute("position", new T.BufferAttribute(starData, 3));
        const starsMat = new T.PointsMaterial({
          size: 1.35,
          sizeAttenuation: false,
          color: "#b8a2d1",
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        });
        disposables.push(stars, starsMat);
        g.scene().add(new T.Points(stars, starsMat));

        function cameraFit() {
          if (local.size)
            g.zoomToFit(
              anim(430),
              Math.max(29, Math.min(100, Math.min(width, height) * 0.115)),
            );
          update = true;
        }
        function cameraFocus() {
          const id = live.current.flightTarget ?? live.current.focus;
          const n = id ? local.get(id) : null;
          if (!n || !pos(n)) return;
          const target = new T.Vector3(n.x, n.y, n.z);
          const offset = g.camera().position.clone().sub(controls.target);
          if (offset.lengthSq() < 1) offset.set(3, 2, 6);
          const distance = Math.max(
            68,
            Math.min(203, Math.min(width, height) * 0.33),
          );
          offset.setLength(distance);
          g.cameraPosition(
            target.clone().add(offset),
            target,
            anim(live.current.flightTarget ? 650 : 450),
          );
          update = true;
        }
        function zoom(scale: number) {
          const delta = g.camera().position.clone().sub(controls.target);
          if (!delta.lengthSq()) return;
          delta.setLength(Math.min(4700, Math.max(27, delta.length() * scale)));
          g.cameraPosition(
            controls.target.clone().add(delta),
            controls.target,
            anim(250),
          );
          update = true;
        }
        function refreshStyle() {
          route = new Set(live.current.marked);
          hotEdges = new Set(live.current.markedEdges);
          focused = new Set(route);
          if (live.current.focus && local.has(live.current.focus))
            focused.add(live.current.focus);
          if (live.current.flightTarget && local.has(live.current.flightTarget))
            focused.add(live.current.flightTarget);
          const primary = live.current.flightTarget ?? live.current.focus;
          for (const edge of links) {
            if (
              edge.sourceId === primary ||
              edge.targetId === primary ||
              hotEdges.has(edge.id)
            ) {
              focused.add(edge.sourceId);
              focused.add(edge.targetId);
            }
          }
          const hasFocus = focused.size > 0;
          alpha = hasFocus ? 0.18 : 1;
          for (const mat of faint.values()) mat.opacity = alpha;
          for (const [id, visual] of meshById) {
            const n = local.get(id)!;
            const current = id === primary,
              strong = current || route.has(id);
            visual.solid.material = fill(
              current ? Pearl : strong ? Gold : paletteFor(n),
              hasFocus && !focused.has(id),
            );
            if (visual.ring)
              visual.ring.visible =
                strong || (!hasFocus && n.type === "Dynasty");
            if (visual.halo)
              visual.halo.visible =
                strong || (!hasFocus && n.type === "Dynasty");
          }
          const immediate = (edge: Link) =>
            edge.sourceId === primary || edge.targetId === primary;
          const attention = (edge: Link) =>
            hotEdges.has(edge.id) || immediate(edge);
          const darkTheme = live.current.dark;
          g.linkColor((edge) =>
            hotEdges.has(edge.id)
              ? Gold
              : immediate(edge)
                ? darkTheme
                  ? "#e0bd91"
                  : "#9e7446"
                : hasFocus
                  ? "rgba(128,117,128,0.19)"
                  : darkTheme
                    ? relationColour(edge.type)
                    : mutedLine,
          )
            .linkOpacity(0.71)
            .linkWidth((edge) =>
              hotEdges.has(edge.id)
                ? 1.7
                : immediate(edge)
                  ? 0.82
                  : hasFocus
                    ? 0.08
                    : 0.24,
            )
            .linkDirectionalArrowLength((edge) =>
              !noDirection.has(edge.type) && (!hasFocus || attention(edge))
                ? hotEdges.has(edge.id)
                  ? 3.6
                  : 2.25
                : 0,
            )
            .linkDirectionalArrowRelPos(0.66)
            .linkDirectionalParticles((edge) =>
              !reduced() && attention(edge) && !noDirection.has(edge.type)
                ? 1
                : 0,
            )
            .linkDirectionalParticleWidth(1.25)
            .linkDirectionalParticleSpeed(0.006);
          starsMat.opacity = darkTheme ? 0.52 : 0.2;
          update = true;
        }
        g.showNavInfo(false)
          .backgroundColor("rgba(0,0,0,0)")
          .width(width)
          .height(height)
          .nodeId("id")
          .nodeVal((n) => radius(n))
          .graphData({ nodes: [...local.values()], links })
          .nodeThreeObject((n) => {
            const container = new T.Group();
            const primary = live.current.flightTarget ?? live.current.focus,
              selected = n.id === primary || route.has(n.id);
            const size = radius(n),
              solid = new T.Mesh(
                sphere,
                fill(
                  n.id === primary ? Pearl : selected ? Gold : paletteFor(n),
                  focused.size > 0 && !focused.has(n.id),
                ),
              );
            solid.scale.setScalar(size);
            container.add(solid);
            const rim = new T.Mesh(ring, ringMat);
            rim.scale.setScalar(size * 1.23);
            rim.rotation.set(0.46, 0.32, 0.13);
            const halo = new T.Sprite(haloMat);
            halo.scale.setScalar(size * 4.2);
            rim.visible = halo.visible =
              selected || (!focused.size && n.type === "Dynasty");
            container.add(rim, halo);
            meshById.set(n.id, { solid, ring: rim, halo });
            return container;
          })
          .nodeThreeObjectExtend(false)
          .enableNodeDrag(false)
          .nodeLabel((n) => {
            const el = document.createElement("span");
            el.className = "mah-cosmos-tooltip";
            el.lang = live.current.lang;
            el.textContent = name(n, live.current.lang);
            return el;
          })
          .linkLabel((e) => {
            const el = document.createElement("span");
            el.className = "mah-cosmos-tooltip";
            el.lang = live.current.lang;
            const title = live.current.lang === "si" ? e.label_si : e.label_en;
            const ch = e.citations
              .slice(0, 3)
              .map((c) => c.chapter)
              .join(", ");
            el.textContent = ch
              ? title +
                " · " +
                (live.current.lang === "si" ? "පරිච්ඡේද " : "Ch. ") +
                ch
              : title;
            return el;
          })
          .onNodeHover((n) => {
            hovered = n?.id ?? null;
            update = true;
          })
          .onNodeClick((n) => live.current.onPick(n.id))
          .cooldownTicks(134)
          .onEngineTick(() => {
            update = true;
          })
          .onEngineStop(() => {
            engineActive = false;
            if (live.current.focus || live.current.flightTarget) cameraFocus();
            else cameraFit();
          });
        const d3 = g.d3Force("link") as unknown as
          | { distance?: (accessor: (e: Link) => number) => void }
          | undefined;
        d3?.distance?.((e) =>
          e.type === "BELONGS_TO_DYNASTY"
            ? 29
            : e.type === "CITED_IN"
              ? 85
              : 55,
        );
        let forceNodes: Node[] = [];
        const force = Object.assign(
          (power: number) => {
            for (const n of forceNodes) {
              if (!pos(n)) continue;
              const group = groupFor(n),
                c = group ? positions.get(group) : undefined;
              if (!c) continue;
              const weight = n.type === "Dynasty" ? 0.22 : 0.095;
              n.vx = (n.vx ?? 0) + (c.x - n.x) * power * weight;
              n.vy = (n.vy ?? 0) + (c.y - n.y) * power * weight;
              n.vz = (n.vz ?? 0) + (c.z - n.z) * power * weight;
            }
          },
          {
            initialize: (v: Node[]) => {
              forceNodes = v;
            },
          },
        );
        g.d3Force("dynasties", force);
        let desiredOrbit = false;
        motionCheck = () => {
          controls.autoRotate =
            desiredOrbit &&
            !reduced() &&
            !live.current.focus &&
            !live.current.flightTarget;
          refreshStyle();
        };
        media.addEventListener("change", motionCheck);
        actions.current = {
          fit: cameraFit,
          zoom,
          focus: cameraFocus,
          style: refreshStyle,
          orbit: (on) => {
            desiredOrbit = on;
            motionCheck?.();
          },
          invalidate: () => {
            update = true;
          },
        };

        const projected = new T.Vector3();
        const metrics = document.createElement("canvas").getContext("2d")!;
        const measure = new Map<
          string,
          { text: string; width: number; height: number }
        >();
        const font = '600 12px "Noto Sans Sinhala", system-ui, sans-serif';
        function renderLabels(time: number) {
          if (!active) return;
          frame = requestAnimationFrame(renderLabels);
          if (time - last < 83) return;
          const camera = g.camera(),
            p = camera.position,
            q = camera.quaternion;
          const key = [p.x, p.y, p.z, q.x, q.y, q.z, q.w]
            .map((x) => Math.round(x * 10000))
            .join(",");
          if (!update && !engineActive && key === cameraKey) return;
          update = false;
          last = time;
          cameraKey = key;
          const layer = labels.current;
          if (!layer) return;
          const current = live.current,
            focusId = current.flightTarget ?? current.focus;
          const priorities = [...local.values()]
            .map((n) => ({
              n,
              focus: n.id === focusId,
              marked: route.has(n.id),
              near: focused.has(n.id),
            }))
            .filter(
              (row) =>
                row.focus ||
                row.marked ||
                row.near ||
                row.n.id === hovered ||
                (!focused.size && rank(row.n) > 0),
            )
            .sort(
              (a, b) =>
                Number(b.focus) - Number(a.focus) ||
                Number(b.marked) - Number(a.marked) ||
                Number(b.n.id === hovered) - Number(a.n.id === hovered) ||
                rank(b.n) - rank(a.n) ||
                (degree.get(b.n.id) ?? 0) - (degree.get(a.n.id) ?? 0) ||
                a.n.id.localeCompare(b.n.id),
            )
            .slice(0, width < 510 ? 34 : 61);
          const used: Box[] = [];
          const controlBox = tools.current?.getBoundingClientRect(),
            rootBox = root.getBoundingClientRect();
          if (controlBox)
            used.push({
              left: controlBox.left - rootBox.left - 4,
              top: controlBox.top - rootBox.top - 4,
              right: controlBox.right - rootBox.left + 4,
              bottom: controlBox.bottom - rootBox.top + 4,
            });
          const seen = new Set<string>(),
            nextSlots = new Map<string, number>();
          for (const row of priorities) {
            const { n } = row;
            if (!pos(n)) continue;
            projected.set(n.x, n.y, n.z).project(camera);
            if (
              projected.z < -1 ||
              projected.z > 1 ||
              Math.abs(projected.x) > 1 ||
              Math.abs(projected.y) > 1
            )
              continue;
            const x = ((projected.x + 1) * width) / 2,
              y = ((1 - projected.y) * height) / 2,
              raw = name(n, current.lang);
            const max = Math.min(170, width * 0.44),
              metricKey = raw + ":" + max;
            let m = measure.get(metricKey);
            if (!m) {
              metrics.font = font;
              const segments =
                typeof Intl.Segmenter === "function"
                  ? [
                      ...new Intl.Segmenter(current.lang, {
                        granularity: "grapheme",
                      }).segment(raw),
                    ].map((x) => x.segment)
                  : Array.from(raw);
              let text = raw;
              while (
                segments.length > 1 &&
                metrics.measureText(text).width + 13 > max
              ) {
                segments.pop();
                text = segments.join("") + "…";
              }
              m = {
                text,
                width: Math.max(
                  24,
                  Math.min(
                    max,
                    Math.ceil(metrics.measureText(text).width) + 13,
                  ),
                ),
                height: 24,
              };
              measure.set(metricKey, m);
            }
            const ordering = [previous.get(n.id), ...movement.keys()].filter(
              (choice): choice is number => choice !== undefined,
            );
            let placed: Box | undefined,
              slot = 0;
            const nodeRadius = Math.max(6, radius(n) * 1.38);
            for (const index of ordering) {
              const [dx, dy, extra] = movement[index],
                shift = nodeRadius + 4 + extra * 17;
              const left =
                  x +
                  (dx < 0 ? -shift - m.width : dx > 0 ? shift : -m.width / 2),
                top =
                  y +
                  (dy < 0 ? -shift - m.height : dy > 0 ? shift : -m.height / 2);
              const rect = {
                left,
                top,
                right: left + m.width,
                bottom: top + m.height,
              };
              if (
                left >= 6 &&
                top >= 6 &&
                rect.right < width - 6 &&
                rect.bottom < height - 6 &&
                !used.some((b) => overlap(rect, b))
              ) {
                placed = rect;
                slot = index;
                break;
              }
            }
            if (!placed) continue;
            used.push(placed);
            seen.add(n.id);
            nextSlots.set(n.id, slot);
            let el = items.get(n.id);
            if (!el) {
              el = document.createElement("span");
              el.className = "mah-cosmos-label";
              el.dataset.node = n.id;
              items.set(n.id, el);
              layer.append(el);
            }
            el.textContent = m.text;
            el.lang = current.lang;
            el.dataset.emphasis = row.focus
              ? "selected"
              : row.marked
                ? "route"
                : n.type === "Dynasty"
                  ? "dynasty"
                  : "normal";
            el.style.width = m.width + "px";
            el.style.transform =
              "translate3d(" + placed.left + "px," + placed.top + "px,0)";
          }
          for (const [id, el] of items)
            if (!seen.has(id)) {
              el.remove();
              items.delete(id);
            }
          previous = nextSlots;
        }
        observer = new ResizeObserver(([entry]) => {
          if (!entry.contentRect.width || !entry.contentRect.height) return;
          const first = width <= 1 || height <= 1;
          width = entry.contentRect.width;
          height = entry.contentRect.height;
          g.width(width).height(height);
          update = true;
          if (first && engineActive === false) {
            if (live.current.focus) cameraFocus();
            else cameraFit();
          }
        });
        observer.observe(root);
        motionCheck();
        setStatus("ready");
        if (live.current.flightTarget || live.current.focus) cameraFocus();
        else cameraFit();
        frame = requestAnimationFrame(renderLabels);
      } catch {
        failure();
      }
    })();
    return () => {
      active = false;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      if (motionCheck) media.removeEventListener("change", motionCheck);
      for (const item of items.values()) item.remove();
      view?._destructor();
      for (const item of disposables) item.dispose();
      actions.current = {};
    };
  }, [nodes, edges]);

  useEffect(() => {
    actions.current.style?.();
    actions.current.orbit?.(orbit);
  }, [focus, flightTarget, marked, markedEdges, dark, orbit]);
  useEffect(() => {
    actions.current.focus?.();
  }, [focus, flightTarget]);
  useEffect(() => {
    actions.current.invalidate?.();
  }, [lang]);
  return (
    <div
      className="graph-stage mah-cosmos"
      data-dark={dark}
      data-render-state={status}
      aria-label={ui.graph}
    >
      <div className="graph mah-cosmos-scene" ref={host} />
      <div className="mah-cosmos-labels" ref={labels} aria-hidden="true" />
      {status !== "ready" ? (
        <p className="mah-cosmos-status" role="status">
          {status === "loading" ? ui.preparing : ui.fallback}
        </p>
      ) : (
        <div
          className="mah-cosmos-controls"
          ref={tools}
          role="group"
          aria-label={ui.controls}
        >
          <button
            type="button"
            aria-label={ui.zoomIn}
            title={ui.zoomIn}
            onClick={() => actions.current.zoom?.(0.76)}
          >
            +
          </button>
          <button
            type="button"
            aria-label={ui.zoomOut}
            title={ui.zoomOut}
            onClick={() => actions.current.zoom?.(1.32)}
          >
            −
          </button>
          <button
            type="button"
            aria-label={ui.fit}
            title={ui.fit}
            onClick={() => actions.current.fit?.()}
          >
            ⌖
          </button>
          <button
            type="button"
            aria-label={orbit ? ui.pause : ui.orbit}
            title={orbit ? ui.pause : ui.orbit}
            aria-pressed={orbit}
            disabled={reduced()}
            onClick={() => setOrbit((x) => !x)}
          >
            {orbit ? "Ⅱ" : "▷"}
          </button>
          <span className="mah-cosmos-hint">{ui.hint}</span>
        </div>
      )}
    </div>
  );
}
