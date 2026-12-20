import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import raw from "../data/mahavamsa-kg.json";
import audit from "../.generated/kg-audit.json";
import {
  answer,
  colours,
  groups,
  name,
  path,
  search,
  type Answer,
  type Citation,
  type Edge,
  type Entity,
  type Graph,
  type Hop,
  type Lang,
  type NodeType,
} from "./graph";
import { Canvas, type Mode } from "./canvas";
import { copy } from "./strings";
import { About } from "./about";
const Cosmos = lazy(() =>
  import("./cosmos").then((m) => ({ default: m.Cosmos })),
);
const journeys = [
  {
    key: "founding",
    en: "Vijaya to Anuradhapura",
    si: "විජය සිට අනුරාධපුරය දක්වා",
    stops: ["vijaya", "pandukabhaya", "anuradhapura"],
  },
  {
    key: "mahinda",
    en: "The arrival of Mahinda",
    si: "මහින්දාගමනය",
    stops: ["mahinda", "mahinda-arrival", "devanampiya-tissa"],
  },
  {
    key: "stupa",
    en: "Dutugemunu and the Great Stūpa",
    si: "දුටුගැමුණු සහ මහාථූපය",
    stops: ["dutugemunu", "ruwanwelisaya"],
  },
  {
    key: "sigiriya",
    en: "The Sigiriya succession",
    si: "සීගිරි රාජ අනුප්‍රාප්තිය",
    stops: ["dhatusena", "kassapa-i", "moggallana-i"],
  },
] as const;
const extra = {
  en: {
    cosmos: "3D Cosmos",
    hierarchy: "2D Dynasty Tree",
    about: "About & Sources",
    journeys: "Quick journeys",
    fly: "Fly through path",
    stop: "Stop flight",
    previous: "Previous step",
    next: "Next step",
    step: "Step",
    fallback: "3D is unavailable on this device. Showing the 2D graph.",
    loading: "Loading 3D Cosmos…",
    explicit: "Explicit in the text",
    inferred: "Editorial inference",
    events: "Events",
    person: "Historical person",
  },
  si: {
    cosmos: "3D සබඳතා විශ්වය",
    hierarchy: "රජ වංශ ධුරාවලිය",
    about: "තොරතුරු සහ මූලාශ්‍ර",
    journeys: "තෝරාගත් ගමන් මාර්ග",
    fly: "මාර්ගය ඔස්සේ පියාසර කරන්න",
    stop: "පියාසැරිය නවත්වන්න",
    previous: "පෙර පියවර",
    next: "ඊළඟ පියවර",
    step: "පියවර",
    fallback: "මෙම උපාංගයේ 3D ලබාගත නොහැක. 2D ජාලය පෙන්වයි.",
    loading: "3D ජාලය පූරණය වෙමින්…",
    explicit: "මූලාශ්‍රයේ සෘජු සඳහන",
    inferred: "සංස්කාරක නිගමනය",
    events: "සිදුවීම්",
    person: "ඓතිහාසික පුද්ගලයා",
  },
};

import "./style.css";

const g = raw as unknown as Graph;
const byId = new Map(g.nodes.map((n) => [n.id, n]));
const sorts = (list: Entity[], l: Lang) =>
  [...list].sort((a, b) => name(a, l).localeCompare(name(b, l), l));
const chapterCount = audit.chapters;
const monarchs = g.nodes.filter((n) => n.type === "Monarch"),
  dynasties = g.nodes.filter((n) => n.type === "Dynasty"),
  capitals = g.nodes.filter((n) => n.type === "Capital");
const years = monarchs
  .map((n) => n.reign_start)
  .filter((n): n is number => typeof n === "number");
const low = Math.min(-543, ...years),
  high = Math.max(1017, ...years);
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private browser */
  }
};
const savedLang = read("mahavamsa-language");
const nodeLabelKeys = {
  Monarch: "monarch",
  Dynasty: "dynastyNode",
  Capital: "capitalNode",
  Monument: "monument",
  HistoricalEvent: "event",
  SourceChapter: "sourceNode",
  RoyalFigure: "royalFigure",
  HistoricalPerson: "person",
} as const;
const answerKeys = {
  builder: "builder",
  dynasty: "dynastyAnswer",
  lineage: "familyAnswer",
  successor: "succAnswer",
  entities: "entityAnswer",
  unknown: "unanswered",
} as const;
function App() {
  const [lang, setLang] = useState<Lang>(savedLang === "en" ? "en" : "si"),
    [dark, setDark] = useState(read("mahavamsa-theme") === "dark"),
    [mode, setMode] = useState<Mode | "cosmos">("cosmos"),
    [about, setAbout] = useState(location.hash === "#about"),
    [noWebGL, setNoWebGL] = useState(false),
    [flight, setFlight] = useState<number | null>(null),
    [flightPlaying, setFlightPlaying] = useState(false),
    [q, setQ] = useState(""),
    [selected, pick] = useState<string | null>(null),
    [dyn, setDyn] = useState(""),
    [cap, setCap] = useState(""),
    [rel, setRel] = useState(""),
    [era, setEra] = useState(""),
    [year, setYear] = useState(high),
    [list, setList] = useState(false),
    [askOpen, setAskOpen] = useState(false),
    [question, setQuestion] = useState(""),
    [reply, setReply] = useState<Answer | null>(null),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [strict, setStrict] = useState(false),
    [trail, setTrail] = useState<Hop[] | null | undefined>(undefined),
    [running, setRunning] = useState(false);
  const t = copy[lang],
    ux = extra[lang],
    aboutHeading = useRef<HTMLHeadingElement>(null),
    savedScroll = useRef(0),
    lastAbout = useRef(false),
    input = useRef<HTMLInputElement>(null),
    questionInput = useRef<HTMLInputElement>(null),
    askButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sync = () => setAbout(location.hash === "#about");
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  useEffect(() => {
    if (about) {
      lastAbout.current = true;
      setAskOpen(false);
      setFlightPlaying(false);
      aboutHeading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else if (lastAbout.current) {
      lastAbout.current = false;
      window.scrollTo(0, savedScroll.current);
    }
  }, [about]);
  const page = (value: boolean) => {
    if (about === value) return;
    if (value) savedScroll.current = window.scrollY;
    history.pushState(
      {},
      "",
      value ? "#about" : location.pathname + location.search,
    );
    setAbout(value);
  };
  useEffect(() => {
    if (!flightPlaying || flight === null || !trail?.length || about) return;
    const hop = trail[flight];
    const arrived = selected === hop.to;
    const timer = window.setTimeout(
      () => {
        if (!arrived) {
          pick(hop.to);
          return;
        }
        if (flight + 1 >= trail.length) {
          setFlightPlaying(false);
          return;
        }
        setFlight(flight + 1);
        pick(trail[flight + 1].to);
      },
      arrived ? 2700 : 750,
    );
    return () => window.clearTimeout(timer);
  }, [flight, flightPlaying, trail, about, selected]);
  const stopFlight = () => {
    setFlight(null);
    setFlightPlaying(false);
  };
  const jumpFlight = (next: number, autoplay = false) => {
    if (!trail || next < 0 || next >= trail.length) return;
    if (autoplay) setMode("cosmos");
    const animate =
      autoplay &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFlight(next);
    setFlightPlaying(animate);
    pick(animate ? trail[next].from : trail[next].to);
  };
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === "si"
        ? "මහාවංසය | රාජධානි සබඳතා"
        : "Mahāvaṃsa | A digital history atlas";
    write("mahavamsa-language", lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    write("mahavamsa-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (askOpen) {
          setAskOpen(false);
          askButton.current?.focus();
        } else if (selected) pick(null);
        else setQ("");
      }
      if (
        (e.key === "/" &&
          !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)) ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [selected, askOpen]);
  useEffect(() => {
    if (askOpen) questionInput.current?.focus();
  }, [askOpen]);
  const hits = useMemo(() => search(g, q).slice(0, 8), [q]);
  const eras: Record<string, (y: number) => boolean> = {
    early: (y) => y < -250,
    middle: (y) => y >= -250 && y < 300,
    late: (y) => y >= 300,
  };
  const visible = useMemo(() => {
    const filtered = Boolean(dyn || cap || era || year < high);
    const monarchKeys = new Set(
      monarchs
        .filter(
          (n) =>
            (!dyn || n.dynasty_id === dyn) &&
            (!cap || n.capital_id === cap) &&
            (!era ||
              (typeof n.reign_start === "number" &&
                eras[era](n.reign_start))) &&
            (year === high ||
              (typeof n.reign_start === "number" && n.reign_start <= year)),
        )
        .map((n) => n.id),
    );
    const permitted = g.edges.filter(
      (e) =>
        e.type !== "CITED_IN" &&
        (!rel || groups[rel]?.includes(e.type)) &&
        [e.source, e.target].every(
          (id) => byId.get(id)?.type !== "Monarch" || monarchKeys.has(id),
        ),
    );
    const incident = new Set(permitted.flatMap((e) => [e.source, e.target]));
    const nodes = g.nodes.filter(
      (n) =>
        n.type !== "SourceChapter" &&
        (n.type === "Monarch" && !rel
          ? monarchKeys.has(n.id)
          : (!filtered && !rel) || incident.has(n.id)),
    );
    const ids = new Set(nodes.map((n) => n.id));
    return {
      nodes,
      edges: permitted.filter((e) => ids.has(e.source) && ids.has(e.target)),
      ids,
    };
  }, [dyn, cap, era, year, rel]);
  const resetOnFilter = useRef(true);
  useEffect(() => {
    if (!resetOnFilter.current) {
      resetOnFilter.current = true;
      return;
    }
    setTrail(undefined);
    setRunning(false);
    setFlight(null);
    setFlightPlaying(false);
  }, [visible]);
  const shown = selected ? byId.get(selected) : undefined;
  const connections = shown
    ? g.edges.filter(
        (e) =>
          e.type !== "CITED_IN" &&
          (e.source === shown.id || e.target === shown.id),
      )
    : [];
  const marked = useMemo(
    () =>
      trail
        ? [...new Set(trail.flatMap((h) => [h.from, h.to]))]
        : (reply?.ids ?? []),
    [trail, reply],
  );
  const markedEdges = useMemo(
    () =>
      trail
        ? trail.map((h) => h.edge.id)
        : (reply?.edges.map((e) => e.id) ?? []),
    [trail, reply],
  );
  const choose = (id: string, reset = false) => {
    if (reset && !visible.ids.has(id)) {
      setDyn("");
      setCap("");
      setRel("");
      setEra("");
      setYear(high);
    }
    pick(id);
    stopFlight();
    setTrail(undefined);
    setReply(null);
    setRunning(false);
    setQ("");
  };
  const markPath = () => {
    stopFlight();
    setReply(null);
    setRunning(true);
    setTrail(path(visible.edges, from, to, strict));
    if (from) pick(from);
  };
  const startJourney = (stops: readonly string[]) => {
    const next: Hop[] = [];
    for (let i = 1; i < stops.length; i++) {
      const part = path(g.edges, stops[i - 1], stops[i]);
      if (!part) {
        setRunning(true);
        setTrail(null);
        return;
      }
      next.push(...part);
    }
    if (dyn || cap || rel || era || year !== high)
      resetOnFilter.current = false;
    setDyn("");
    setCap("");
    setRel("");
    setEra("");
    setYear(high);
    setReply(null);
    setFrom(stops[0]);
    setTo(stops[stops.length - 1]);
    setStrict(false);
    setRunning(true);
    setTrail(next);
    setMode("cosmos");
    setFlight(0);
    setFlightPlaying(
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    pick(
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? next[0]?.to
        : next[0]?.from) ?? stops[0],
    );
  };
  const ask = (value: string) => {
    const s = value.trim();
    if (!s) return;
    setQuestion(s);
    stopFlight();
    setTrail(undefined);
    setRunning(false);
    const result = answer(g, s);
    setReply(result);
    if (result.ids.length) {
      setDyn("");
      setCap("");
      setRel("");
      setEra("");
      setYear(high);
      pick(result.ids[0]);
    }
  };
  const date = (value: number) =>
    lang === "si"
      ? (value < 0 ? "ක්‍රි.පූ. " : "ක්‍රි.ව. ") + Math.abs(value)
      : Math.abs(value) + (value < 0 ? " BCE" : " CE");
  const reign = (n: Entity) =>
    typeof n.reign_start === "number" && typeof n.reign_end === "number"
      ? (lang === "si" ? "ආ. " : "c. ") +
        date(n.reign_start) +
        " – " +
        date(n.reign_end)
      : typeof n.reign_start === "number"
        ? (lang === "si" ? "ආ. " : "c. ") + date(n.reign_start)
        : t.unknown;
  const type = (x: NodeType) =>
    x === "HistoricalPerson"
      ? ux.person
      : t[nodeLabelKeys[x as Exclude<NodeType, "HistoricalPerson">]];
  const receipt = (e: Edge) => (
    <div className="receipt-meta">
      <strong>
        {e.evidence_type === "explicit" ? ux.explicit : ux.inferred}
      </strong>
      <p>{lang === "si" ? e.quote_summary_si : e.quote_summary_en}</p>
      <a href={e.citation.url} target="_blank" rel="noreferrer">
        {lang === "si" ? e.citation.si : e.citation.en} ↗
      </a>
    </div>
  );
  const cite = (citations: Citation[], limit = 10) => (
    <ul className="citations">
      {citations.slice(0, limit).map((c, i) => (
        <li key={c.work + c.chapter + c.url + i}>
          <a href={c.url} target="_blank" rel="noreferrer">
            {lang === "si"
              ? c.work === "Mahavamsa"
                ? "මහාවංසය"
                : c.work === "Culavamsa"
                  ? "චූළවංසය"
                  : c.work
              : c.work}{" "}
            {c.chapter}
            {c.locator ? " · " + c.locator : ""}{" "}
            <span aria-hidden="true">↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
  const options = (nodes: Entity[], placeholder: string = t.all) => (
    <>
      <option value="">{placeholder}</option>
      {sorts(nodes, lang).map((n) => (
        <option key={n.id} value={n.id}>
          {name(n, lang)}
        </option>
      ))}
    </>
  );
  const clear = () => {
    stopFlight();
    pick(null);
    setTrail(undefined);
    setReply(null);
    setRunning(false);
  };
  const liveHop = flight !== null ? trail?.[flight] : undefined;
  const confidenceLabel = (s: string) =>
    (
      ({
        traditional: t.Traditional,
        chronicle: t.Chronicle,
        corroborated: t.Corroborated,
        editorial: t.Editorial,
      }) as Record<string, string>
    )[s] ?? s;
  return (
    <>
      <a className="skip" href={about ? "#about" : "#explore"}>
        {about ? ux.about : t.explorer}
      </a>
      <header className="mast">
        <div className="site-width mast-inner">
          <a
            className="brand"
            href="#top"
            onClick={(e) => {
              if (about) {
                e.preventDefault();
                page(false);
              }
            }}
          >
            <span className="seal" aria-hidden="true">
              ❖
            </span>
            <span>
              {t.brand}
              <small>{t.archive}</small>
            </span>
          </a>
          <div className="top-actions">
            <a
              className="about-link"
              href={about ? "#top" : "#about"}
              aria-current={about ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                page(!about);
              }}
            >
              {about ? t.explorer : ux.about}
            </a>
            <button
              ref={askButton}
              className="ask-btn"
              aria-expanded={askOpen}
              aria-controls={askOpen ? "ask-panel" : undefined}
              onClick={() => setAskOpen(!askOpen)}
            >
              {t.ask}
            </button>
            <div className="langs" aria-label="Language">
              <button
                lang="si"
                aria-pressed={lang === "si"}
                onClick={() => setLang("si")}
              >
                සිංහල
              </button>
              <button
                lang="en"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
              >
                English
              </button>
            </div>
            <button
              className="theme"
              aria-label={t.theme}
              aria-pressed={dark}
              onClick={() => setDark(!dark)}
            >
              {dark ? "☀" : "◐"}
            </button>
          </div>
        </div>
      </header>
      {about && (
        <About
          graph={g}
          lang={lang}
          show={() => page(false)}
          heading={aboutHeading}
          typeLabel={type}
        />
      )}
      <main id="top" className="site-width" hidden={about}>
        <section className="hero">
          <div>
            <p className="overline">
              <span>01</span> {t.archive}
            </p>
            <h1>{t.hero}</h1>
            <p className="intro">{t.intro}</p>
          </div>
          <dl className="stats">
            {[
              [
                g.nodes.filter((n) => n.type !== "SourceChapter").length,
                t.entities,
              ],
              [g.edges.filter((e) => e.type !== "CITED_IN").length, t.links],
              [chapterCount, t.chapters],
            ].map(([v, l]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="explore" tabIndex={-1} className="explore">
          <div className="explore-head">
            <div>
              <p className="overline">
                <span>02</span> {t.explorer}
              </p>
              <h2>{t.explorer}</h2>
            </div>
            <div className="search">
              <label className="sr-only" htmlFor="search">
                {t.find}
              </label>
              <span aria-hidden="true">⌕</span>
              <input
                id="search"
                type="search"
                ref={input}
                value={q}
                placeholder={t.find}
                aria-controls={q ? "search-results" : undefined}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && hits[0]) choose(hits[0].id, true);
                  if (e.key === "ArrowDown" && hits[0])
                    document
                      .querySelector<HTMLButtonElement>(
                        "#search-results button",
                      )
                      ?.focus();
                }}
              />
              <kbd>/</kbd>
              {q && (
                <div className="search-results" id="search-results">
                  {hits.length ? (
                    hits.map((n) => (
                      <button key={n.id} onClick={() => choose(n.id, true)}>
                        {name(n, lang)} <small>{type(n.type)}</small>
                      </button>
                    ))
                  ) : (
                    <p role="status">{t.no}</p>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="mode-row" aria-label={t.explorer}>
            {(["cosmos", "hierarchy", "timeline"] as const).map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setFlightPlaying(false);
                }}
              >
                {m === "cosmos"
                  ? ux.cosmos
                  : m === "hierarchy"
                    ? ux.hierarchy
                    : t.timeline}
              </button>
            ))}
            <button
              className="list-btn"
              aria-expanded={list}
              aria-controls={
                list || mode === "timeline" ? "entity-list" : undefined
              }
              onClick={() => setList(!list)}
            >
              {t.showList} {list ? "−" : "+"}
            </button>
          </div>
          <div className="journeys" aria-label={ux.journeys}>
            <p>{ux.journeys}</p>
            {journeys
              .filter((j) => j.stops.every((id) => byId.has(id)))
              .map((j) => (
                <button
                  type="button"
                  key={j.key}
                  onClick={() => startJourney(j.stops)}
                >
                  {lang === "si" ? j.si : j.en}
                </button>
              ))}
          </div>
          <details className="filters">
            <summary>{t.filters}</summary>
            <div className="filter-grid">
              <label>
                {t.eraGroup}
                <select value={era} onChange={(e) => setEra(e.target.value)}>
                  <option value="">{t.eraAll}</option>
                  {Object.keys(eras).map((k) => (
                    <option key={k} value={k}>
                      {t[k as "early" | "middle" | "late"]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t.dynasty}
                <select value={dyn} onChange={(e) => setDyn(e.target.value)}>
                  {options(dynasties)}
                </select>
              </label>
              <label>
                {t.capital}
                <select value={cap} onChange={(e) => setCap(e.target.value)}>
                  {options(capitals)}
                </select>
              </label>
              <label>
                {t.rel}
                <select value={rel} onChange={(e) => setRel(e.target.value)}>
                  <option value="">{t.all}</option>
                  {Object.keys(groups)
                    .filter((k) => k !== "sources")
                    .map((k) => (
                      <option key={k} value={k}>
                        {k === "events"
                          ? ux.events
                          : t[
                              k as
                                | "family"
                                | "succession"
                                | "building"
                                | "conflict"
                                | "places"
                                | "dynasty"
                            ]}
                      </option>
                    ))}
                </select>
              </label>
              <label className="range">
                {t.era}{" "}
                <output>{year === high ? t.rangeAll : date(year)}</output>
                <input
                  type="range"
                  min={low}
                  max={high}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-valuetext={year === high ? t.rangeAll : date(year)}
                />
              </label>
            </div>
          </details>
          <div className="workbench">
            <div className="explore-left">
              {visible.nodes.length > 0 ? (
                mode === "cosmos" && !noWebGL ? (
                  <Suspense
                    fallback={
                      <p className="empty" role="status">
                        {ux.loading}
                      </p>
                    }
                  >
                    <Cosmos
                      nodes={visible.nodes}
                      edges={visible.edges}
                      lang={lang}
                      focus={selected}
                      marked={marked}
                      markedEdges={markedEdges}
                      onPick={choose}
                      dark={dark}
                      flightTarget={flight === null ? null : selected}
                      onWebGLUnavailable={() => setNoWebGL(true)}
                    />
                  </Suspense>
                ) : (
                  <>
                    {mode === "cosmos" && noWebGL && (
                      <p className="access-tip" role="status">
                        {ux.fallback}
                      </p>
                    )}
                    <Canvas
                      nodes={visible.nodes}
                      edges={visible.edges}
                      mode={mode === "cosmos" ? "network" : mode}
                      lang={lang}
                      focus={selected}
                      marked={marked}
                      markedEdges={markedEdges}
                      onPick={choose}
                      dark={dark}
                    />
                  </>
                )
              ) : (
                <p className="empty" role="status">
                  {t.no}
                </p>
              )}
              <div className="legend">
                {Object.keys(nodeLabelKeys)
                  .filter((k) => k !== "SourceChapter")
                  .map((k) => (
                    <span key={k}>
                      <i style={{ background: colours[k as NodeType] }} />
                      {type(k as NodeType)}
                    </span>
                  ))}
              </div>
              <p className="access-tip">{t.keyboard}</p>
              {(list || mode === "timeline") && (
                <div
                  id="entity-list"
                  className="entity-list"
                  aria-label={t.showList}
                >
                  {(mode === "timeline"
                    ? [...visible.nodes].sort(
                        (a, b) =>
                          (a.reign_start ?? Infinity) -
                            (b.reign_start ?? Infinity) ||
                          name(a, lang).localeCompare(name(b, lang)),
                      )
                    : sorts(visible.nodes, lang)
                  ).map((n) => (
                    <button
                      key={n.id}
                      aria-pressed={selected === n.id}
                      onClick={() => choose(n.id)}
                    >
                      <span>
                        {name(n, lang)}
                        {mode === "timeline" && n.type === "Monarch" && (
                          <small>{reign(n)}</small>
                        )}
                      </span>
                      <small>{type(n.type)}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <aside className="inspector" aria-label={t.inspector}>
              {liveHop && (
                <div className="flight-status" aria-live="polite">
                  <p className="overline">
                    {ux.step} {(flight ?? 0) + 1}/{trail?.length}
                  </p>
                  <strong>
                    {name(byId.get(liveHop.from)!, lang)} →{" "}
                    {name(byId.get(liveHop.to)!, lang)}
                  </strong>
                  <p>
                    {lang === "si"
                      ? liveHop.edge.label_si
                      : liveHop.edge.label_en}
                    {liveHop.reverse ? " (" + t.back + ")" : ""}
                  </p>
                  {receipt(liveHop.edge)}
                  {flightPlaying && (
                    <button onClick={() => setFlightPlaying(false)}>
                      {ux.stop}
                    </button>
                  )}
                </div>
              )}
              <div className="inspector-top">
                <p className="overline">{t.inspector}</p>
                {shown && (
                  <button onClick={clear} aria-label={t.clear}>
                    ×
                  </button>
                )}
              </div>
              {shown ? (
                <>
                  <span
                    className="kind"
                    style={{ borderColor: colours[shown.type] }}
                  >
                    {type(shown.type)}
                  </span>
                  <h3>{name(shown, lang)}</h3>
                  <p className="other-name" lang={lang === "si" ? "en" : "si"}>
                    {name(shown, lang === "si" ? "en" : "si")}
                  </p>
                  {shown.type === "Monarch" && (
                    <dl className="fact">
                      <div>
                        <dt>{t.reign}</dt>
                        <dd>{reign(shown)}</dd>
                      </div>
                      {shown.dynasty_id && byId.has(shown.dynasty_id) && (
                        <div>
                          <dt>{t.dynasty}</dt>
                          <dd>
                            <button
                              onClick={() => choose(shown.dynasty_id!, true)}
                            >
                              {name(byId.get(shown.dynasty_id)!, lang)}
                            </button>
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                  <p>{lang === "si" ? shown.bio_si : shown.bio_en}</p>
                  <p className="confidence">
                    {confidenceLabel(shown.confidence_level)}
                  </p>
                  <h4>{t.sources}</h4>
                  {cite(shown.citations)}
                  {connections.length > 0 && (
                    <>
                      <h4>{t.neighbors}</h4>
                      <ul className="neighbors">
                        {connections.map((e) => {
                          const out = e.source === shown.id;
                          const n = byId.get(out ? e.target : e.source)!;
                          return (
                            <li key={e.id}>
                              <button onClick={() => choose(n.id, true)}>
                                <small>
                                  {out ? "→" : "←"}{" "}
                                  {lang === "si" ? e.label_si : e.label_en}
                                </small>
                                <span>{name(n, lang)}</span>
                              </button>
                              {receipt(e)}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </>
              ) : (
                <p>{t.choose}</p>
              )}
              <details className="path" open={running || undefined}>
                <summary>{t.path}</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    markPath();
                  }}
                >
                  <label>
                    {t.from}
                    <select
                      required
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                    >
                      {options(visible.nodes, t.from)}
                    </select>
                  </label>
                  <label>
                    {t.to}
                    <select
                      required
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    >
                      {options(visible.nodes, t.to)}
                    </select>
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={strict}
                      onChange={(e) => setStrict(e.target.checked)}
                    />
                    {t.direct}
                  </label>
                  <button className="primary" type="submit">
                    {t.go}
                  </button>
                </form>
                <div aria-live="polite">
                  {trail === null ? (
                    <p>{t.pathMissing}</p>
                  ) : trail?.length === 0 ? (
                    <p>{t.pathSame}</p>
                  ) : (
                    trail && (
                      <>
                        <div className="path-flight">
                          <button
                            className="primary"
                            type="button"
                            onClick={() =>
                              flightPlaying
                                ? setFlightPlaying(false)
                                : jumpFlight(0, true)
                            }
                          >
                            {flightPlaying ? ux.stop : ux.fly}
                          </button>
                          {flight !== null && (
                            <div>
                              <button
                                type="button"
                                disabled={flight <= 0}
                                onClick={() => jumpFlight(flight - 1)}
                              >
                                {ux.previous}
                              </button>{" "}
                              ·{" "}
                              <span>
                                {ux.step} {flight + 1}/{trail.length}
                              </span>{" "}
                              ·{" "}
                              <button
                                type="button"
                                disabled={flight + 1 >= trail.length}
                                onClick={() => jumpFlight(flight + 1)}
                              >
                                {ux.next}
                              </button>
                            </div>
                          )}
                        </div>
                        <ol className="steps">
                          {trail.map((h, i) => (
                            <li
                              key={h.edge.id + ":" + i}
                              aria-current={flight === i ? "step" : undefined}
                              className={
                                flight === i ? "active-receipt" : undefined
                              }
                            >
                              <strong>
                                {name(byId.get(h.from)!, lang)} →{" "}
                                {name(byId.get(h.to)!, lang)}
                              </strong>
                              <small>
                                {lang === "si"
                                  ? h.edge.label_si
                                  : h.edge.label_en}
                                {h.reverse ? " (" + t.back + ")" : ""}
                              </small>
                              {receipt(h.edge)}
                            </li>
                          ))}
                        </ol>
                      </>
                    )
                  )}
                </div>
              </details>
            </aside>
          </div>
        </section>
        <footer className="footer">
          <h2>{t.how}</h2>
          <p>{t.note}</p>
        </footer>
      </main>
      {askOpen && (
        <section
          className="ask-panel"
          id="ask-panel"
          role="region"
          aria-label={t.ask}
        >
          <div className="inspector-top">
            <h2>{t.ask}</h2>
            <button
              aria-label={t.close}
              onClick={() => {
                setAskOpen(false);
                askButton.current?.focus();
              }}
            >
              ×
            </button>
          </div>
          <p>{t.askIntro}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
          >
            <label htmlFor="question">{t.question}</label>
            <div className="ask-form">
              <input
                id="question"
                ref={questionInput}
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button className="primary">{t.askAction}</button>
            </div>
          </form>
          <div className="suggestions">
            {t.examples.map((x, i) => (
              <button
                key={x}
                lang={lang === "en" && i === 2 ? "si" : lang}
                onClick={() => ask(x)}
              >
                {x}
              </button>
            ))}
          </div>
          {reply && (
            <div aria-live="polite">
              <h3>
                {reply.ids.length ? t[answerKeys[reply.kind]] : t.unanswered}
              </h3>
              <ul className="answers">
                {reply.ids.map((id) => (
                  <li key={id}>
                    <button
                      onClick={() => {
                        choose(id, true);
                        setAskOpen(false);
                        askButton.current?.focus();
                      }}
                    >
                      {name(byId.get(id)!, lang)}
                    </button>
                    {reply.edges
                      .filter((e) =>
                        reply.kind === "builder"
                          ? e.source === id
                          : e.source === id || e.target === id,
                      )
                      .slice(0, 3)
                      .map((e) => (
                        <small key={e.id}>
                          {lang === "si" ? e.label_si : e.label_en}
                        </small>
                      ))}
                  </li>
                ))}
              </ul>
              {cite(
                reply.edges
                  .flatMap((e) => e.citations)
                  .filter(
                    (c, i, a) =>
                      a.findIndex(
                        (x) => x.url === c.url && x.locator === c.locator,
                      ) === i,
                  ),
                6,
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
